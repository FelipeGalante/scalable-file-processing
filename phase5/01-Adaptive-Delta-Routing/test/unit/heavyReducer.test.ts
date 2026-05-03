import { handler } from '../../src/heavyReducer';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { mockClient } from 'aws-sdk-client-mock';

const s3Mock = mockClient(S3Client);
const sqsMock = mockClient(SQSClient);

describe('Phase 5: Heavy Reducer Lambda', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    sqsMock.reset();
    process.env = { ...OLD_ENV, GLOBAL_DELTA_QUEUE_URL: 'https://sqs.mock.url' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should read the SFN manifest, aggregate the success files, and push to SQS', async () => {
    // 1. Mock the manifest.json fetch
    s3Mock.on(GetObjectCommand, { Key: 'prefix/manifest.json' }).resolvesOnce({
      Body: {
        transformToString: async () => JSON.stringify({
          DestinationBucket: 'mock-bucket',
          ResultFiles: {
            SUCCEEDED: [{ Key: 'prefix/SUCCEEDED_0.json', Size: 100 }],
            FAILED: []
          }
        })
      } as any
    });

    // 2. Mock the SUCCEEDED_0.json fetch
    s3Mock.on(GetObjectCommand, { Key: 'prefix/SUCCEEDED_0.json' }).resolvesOnce({
      Body: {
        transformToString: async () => JSON.stringify([
          { Output: "{\"sum\":\"5000\",\"count\":\"2\"}" },
          { Output: "{\"sum\":\"10000\",\"count\":\"5\"}" }
        ])
      } as any
    });

    // 3. Mock SQS SendMessage
    sqsMock.on(SendMessageCommand).resolves({});

    // Execute the Reducer
    await handler({
      fileKey: 'massive-file.txt',
      ResultWriterDetails: {
        Bucket: 'mock-bucket',
        Key: 'prefix/manifest.json'
      }
    });

    // Verify SQS was called exactly once
    const sqsCalls = sqsMock.commandCalls(SendMessageCommand);
    expect(sqsCalls).toHaveLength(1);

    // Verify the math was aggregated accurately using BigInt
    // Total Sum = 5000 + 10000 = 15000
    // Total Count = 2 + 5 = 7
    const sqsPayload = JSON.parse(sqsCalls[0].args[0].input.MessageBody!);

    expect(sqsPayload.fileKey).toBe('massive-file.txt');
    expect(sqsPayload.deltaSum).toBe('15000');
    expect(sqsPayload.deltaCount).toBe('7');
  });
});
