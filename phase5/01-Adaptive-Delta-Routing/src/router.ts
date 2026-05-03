import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import { EventBridgeEvent } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3 = new S3Client(getS3ClientConfig());
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));
const sqs = new SQSClient(getAwsClientConfig());
const sfn = new SFNClient(getAwsClientConfig());

const CHUNK_SIZE = 100 * 1024 * 1024; // 100 MB per chunk for the Heavy Lane

export const handler = async (event: EventBridgeEvent<'Object Created', any>) => {
  const bucket = event.detail.bucket.name;
  const key = event.detail.object.key;
  const filePk = `FILE#s3://${bucket}/${key}`;

  // 1. Get current file size
  const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  const currentSize = head.ContentLength || 0;

  // 2. Get last processed state
  const stateRes = await ddb.send(new GetCommand({
    TableName: process.env.STATE_TABLE_NAME!,
    Key: { pk: filePk, sk: 'STATE' }
  }));

  const lastByte = stateRes.Item?.lastProcessedByte || 0;
  const residual = stateRes.Item?.residualString || '';
  const deltaSize = currentSize - lastByte;

  if (deltaSize <= 0) return;

  console.log(`Delta size for ${key}: ${deltaSize} bytes.`);

  // 3. Mark these bytes as 'claimed' in DDB to prevent race conditions from concurrent router triggers
  await ddb.send(new PutCommand({
    TableName: process.env.STATE_TABLE_NAME!,
    Item: { pk: filePk, sk: 'STATE', lastProcessedByte: currentSize, residualString: '' },
    // Simplified for readability: Use OCC here in production
  }));

  // 4. ADAPTIVE ROUTING: Fast Lane (< 100 MB)
  if (deltaSize <= CHUNK_SIZE) {
    console.log('Routing to Fast Lane (SQS).');
    await sqs.send(new SendMessageCommand({
      QueueUrl: process.env.FAST_LANE_QUEUE_URL!,
      MessageGroupId: key, // Ensures strict per-file ordering for micro-appends
      MessageBody: JSON.stringify({ bucket, key, startByte: lastByte, endByte: currentSize - 1, residual })
    }));
    return;
  }

  // 5. ADAPTIVE ROUTING: Heavy Lane (> 100 MB up to Petabytes)
  console.log('Routing to Heavy Lane (Step Functions Distributed Map).');
  const chunks = [];
  let chunkStart = lastByte;

  // Generate byte boundaries for distributed fan-out
  while (chunkStart < currentSize) {
    const chunkEnd = Math.min(chunkStart + CHUNK_SIZE - 1, currentSize - 1);
    chunks.push({
      bucket,
      key,
      startByte: chunkStart,
      endByte: chunkEnd,
      // Only the very first chunk inherits the residual string from previous executions
      residual: chunkStart === lastByte ? residual : ''
    });
    chunkStart += CHUNK_SIZE;
  }

  await sfn.send(new StartExecutionCommand({
    stateMachineArn: process.env.HEAVY_LANE_SFN_ARN!,
    input: JSON.stringify({
      fileKey: key, 
      chunks
    })
  }));
};
