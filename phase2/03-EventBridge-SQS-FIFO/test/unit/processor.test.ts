import { handler } from '../../src/processor';
import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { SQSEvent } from 'aws-lambda';
import { Readable } from 'stream';

const s3Mock = mockClient(S3Client);
const ddbMock = mockClient(DynamoDBDocumentClient);

describe('Phase 2: EventBridge-SQS-FIFO processor', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    ddbMock.reset();
    process.env = { ...OLD_ENV, STATE_TABLE_NAME: 'test-table' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should process new bytes and update state without OCC', async () => {
    // 1. Mock S3 HeadObject (current file size)
    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 100 });

    // 2. Mock DynamoDB GetCommand (last known state)
    ddbMock.on(GetCommand).resolves({
      Item: {
        fileKey: 's3://test-bucket/test-file.txt',
        lastProcessedByte: 50,
        runningSum: '1000',
        runningCount: '1',
        residualString: '2' // Imagine '2000' got cut as '2' and '000\n'
      }
    });

    // 3. Mock S3 GetObject (fetching delta)
    const mockData = Buffer.from('000\n3000\n4000\n');
    const stream = new Readable({
      read() {
        this.push(mockData);
        this.push(null);
      }
    });
    s3Mock.on(GetObjectCommand).resolves({ Body: stream as any });

    // 4. Mock DynamoDB PutCommand (saving state)
    ddbMock.on(PutCommand).resolves({});

    const mockEventBridgePayload = {
      source: 'aws.s3',
      detail: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } }
    };

    const mockEvent: SQSEvent = {
      Records: [{ body: JSON.stringify(mockEventBridgePayload) } as any],
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    const putCalls = ddbMock.commandCalls(PutCommand);
    expect(putCalls).toHaveLength(1);
    
    const putArgs = putCalls[0].args[0].input;
    // We shouldn't see ConditionExpression because FIFO eliminates race conditions
    expect(putArgs.ConditionExpression).toBeUndefined();
    expect(putArgs.Item?.runningSum).toBe('10000');
    expect(putArgs.Item?.runningCount).toBe('4');
    expect(putArgs.Item?.lastProcessedByte).toBe(100);

    expect(consoleSpy).toHaveBeenCalledWith('Delta Processed successfully. Current Live Average: 2500');

    consoleSpy.mockRestore();
  });
});
