import { handler } from '../../src/router';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SFNClient, StartExecutionCommand } from '@aws-sdk/client-sfn';
import { mockClient } from 'aws-sdk-client-mock';
import { EventBridgeEvent } from 'aws-lambda';

const s3Mock = mockClient(S3Client);
const ddbMock = mockClient(DynamoDBDocumentClient);
const sqsMock = mockClient(SQSClient);
const sfnMock = mockClient(SFNClient);

describe('Phase 5: Adaptive Delta Router', () => {
  const ONE_MB = 1024 * 1024;
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    ddbMock.reset();
    sqsMock.reset();
    sfnMock.reset();
    process.env = {
      ...OLD_ENV,
      STATE_TABLE_NAME: 'test-table',
      FAST_LANE_QUEUE_URL: 'https://sqs.mock',
      HEAVY_LANE_SFN_ARN: 'arn:aws:states:mock'
    };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should route deltas < 100MB to the Fast Lane (SQS)', async () => {
    const currentSize = 50 * ONE_MB; // 50MB
    const lastByte = 0; // Delta = 50MB

    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: currentSize });
    ddbMock.on(GetCommand).resolves({ Item: { lastProcessedByte: lastByte } });
    ddbMock.on(PutCommand).resolves({});
    sqsMock.on(SendMessageCommand).resolves({});

    const mockEvent: EventBridgeEvent<'Object Created', any> = {
      detail: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } }
    } as any;

    await handler(mockEvent);

    expect(sqsMock.commandCalls(SendMessageCommand)).toHaveLength(1);
    expect(sfnMock.commandCalls(StartExecutionCommand)).toHaveLength(0);

    const sqsArgs = sqsMock.commandCalls(SendMessageCommand)[0].args[0].input;
    expect(sqsArgs.MessageGroupId).toBe('test-file.txt');
    const payload = JSON.parse(sqsArgs.MessageBody!);
    expect(payload.startByte).toBe(0);
    expect(payload.endByte).toBe(currentSize - 1);
  });

  it('should route deltas > 100MB to the Heavy Lane and generate proper chunks', async () => {
    const currentSize = 250 * ONE_MB; // 250MB
    const lastByte = 0; // Delta = 250MB

    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: currentSize });
    ddbMock.on(GetCommand).resolves({ Item: { lastProcessedByte: lastByte, residualString: 'leftover' } });
    ddbMock.on(PutCommand).resolves({});
    sfnMock.on(StartExecutionCommand).resolves({});

    const mockEvent: EventBridgeEvent<'Object Created', any> = {
      detail: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } }
    } as any;

    await handler(mockEvent);

    expect(sqsMock.commandCalls(SendMessageCommand)).toHaveLength(0);
    expect(sfnMock.commandCalls(StartExecutionCommand)).toHaveLength(1);

    const sfnArgs = sfnMock.commandCalls(StartExecutionCommand)[0].args[0].input;
    const input = JSON.parse(sfnArgs.input!);

    expect(input.fileKey).toBe('test-file.txt');
    expect(input.chunks).toHaveLength(3); // 0-100, 100-200, 200-250

    // Chunk 1
    expect(input.chunks[0].startByte).toBe(0);
    expect(input.chunks[0].endByte).toBe((100 * ONE_MB) - 1);
    expect(input.chunks[0].residual).toBe('leftover'); // Should inherit residual

    // Chunk 2
    expect(input.chunks[1].startByte).toBe(100 * ONE_MB);
    expect(input.chunks[1].endByte).toBe((200 * ONE_MB) - 1);
    expect(input.chunks[1].residual).toBe(''); // No residual

    // Chunk 3
    expect(input.chunks[2].startByte).toBe(200 * ONE_MB);
    expect(input.chunks[2].endByte).toBe(currentSize - 1); // Exact end
  });
});
