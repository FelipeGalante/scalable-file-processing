import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { SFNClient, ListExecutionsCommand, ExecutionStatus } from '@aws-sdk/client-sfn';
import { Upload } from '@aws-sdk/lib-storage';
import { Readable } from 'stream';
import * as crypto from 'crypto';

// Setup clients pointing to LocalStack or AWS Sandbox Account
// In a real environment, these would be configured via aws-vault or profiles
const s3 = new S3Client({ region: 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-east-1' }));
const sfn = new SFNClient({ region: 'us-east-1' });

// We skip this in standard CI because it requires live AWS credentials.
// It is intended to be run manually: `npm run test:simulation`
describe.skip('Phase 5: End-to-End Heavy Lane Simulation', () => {
  // Using 50MB instead of 500MB so the simulation runs faster locally, 
  // but it's enough to prove the chunking mechanism works if CHUNK_SIZE is lowered for the test.
  const FILE_SIZE_MB = 50; 
  const TARGET_BYTES = FILE_SIZE_MB * 1024 * 1024;
  const BUCKET_NAME = process.env.TEST_BUCKET_NAME || 'test-adaptive-bucket';
  const TABLE_NAME = process.env.TEST_TABLE_NAME || 'AdaptiveSystemState';
  const SFN_ARN = process.env.TEST_SFN_ARN || 'arn:aws:states:us-east-1:000000000000:stateMachine:HeavyLaneStateMachine';
  const TEST_FILE_KEY = `simulations/massive-file-${Date.now()}.txt`;

  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  it('should stream a massive file to S3, trigger SFN, and update DynamoDB', async () => {
    jest.setTimeout(300000); // 5 Minutes

    // 1. Generate Data On-The-Fly (Flat memory profile)
    let generatedBytes = 0;
    const createRandomNumberStream = () => {
      return new Readable({
        read(size) {
          if (generatedBytes >= TARGET_BYTES) {
            this.push(null);
            return;
          }
          // Generate a string of 4-digit numbers separated by newlines
          let chunk = '';
          while (chunk.length < size && generatedBytes + chunk.length < TARGET_BYTES) {
            chunk += `${Math.floor(1000 + Math.random() * 9000)}\n`;
          }
          generatedBytes += chunk.length;
          this.push(Buffer.from(chunk));
        }
      });
    };

    console.log(`Starting dynamic upload of ${FILE_SIZE_MB}MB to s3://${BUCKET_NAME}/${TEST_FILE_KEY}`);

    // 2. Execute Multipart Upload via lib-storage
    const upload = new Upload({
      client: s3,
      params: {
        Bucket: BUCKET_NAME,
        Key: TEST_FILE_KEY,
        Body: createRandomNumberStream(),
      },
      // Break the upload into 5MB parts
      partSize: 5 * 1024 * 1024,
      queueSize: 4, 
    });

    upload.on('httpUploadProgress', (progress) => {
      console.log(`Upload Progress: ${Math.round((progress.loaded! / TARGET_BYTES) * 100)}%`);
    });

    await upload.done();
    console.log('Upload complete. Waiting for EventBridge to trigger Smart Router...');

    // 3. Poll Step Functions to confirm the Heavy Lane was triggered
    let isComplete = false;
    let executionArn = '';
    let retries = 0;

    while (!isComplete && retries < 20) {
      retries++;
      const listExecutions = await sfn.send(new ListExecutionsCommand({
        stateMachineArn: SFN_ARN,
        maxResults: 5,
      }));

      // Find the execution that was started recently
      const activeExecution = listExecutions.executions?.find(e => 
        e.startDate! > new Date(Date.now() - 5 * 60 * 1000)
      );

      if (activeExecution) {
        executionArn = activeExecution.executionArn!;
        console.log(`Found Execution: ${executionArn}. Status: ${activeExecution.status}`);

        if (activeExecution.status === ExecutionStatus.SUCCEEDED) {
          isComplete = true;
          console.log('Step Functions MapReduce completed successfully!');
          break;
        } else if (activeExecution.status === ExecutionStatus.FAILED || activeExecution.status === ExecutionStatus.TIMED_OUT) {
          throw new Error(`Step Functions execution failed or timed out: ${executionArn}`);
        }
      } else {
         console.log('No Step Functions execution found yet. Waiting...');
      }

      await sleep(10000); // Poll every 10 seconds
    }

    expect(isComplete).toBe(true);

    // 4. Wait a few moments for the Global Aggregator SQS queue to process the final SFN result
    console.log('Waiting for Global Aggregator to commit transactions to DynamoDB...');
    await sleep(5000);

    // 5. Verify the DDB State
    const ddbRes = await ddb.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { pk: `FILE#s3://${BUCKET_NAME}/${TEST_FILE_KEY}`, sk: 'STATE' }
    }));

    const fileState = ddbRes.Item;

    // Assertions
    expect(fileState).toBeDefined();
    // The last processed byte should equal the total bytes we uploaded
    expect(fileState?.lastProcessedByte).toBeGreaterThanOrEqual(TARGET_BYTES - 100);

    console.log('✅ End-to-End Simulation Passed!');
  });
});
