import { handler } from '../../src/deltaProcessor';
import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { S3Event } from 'aws-lambda';
import { Readable } from 'stream';

const s3Mock = mockClient(S3Client);
const ddbMock = mockClient(DynamoDBDocumentClient);

describe('Phase 2: OCC and Retries deltaProcessor', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    ddbMock.reset();
    process.env = { ...OLD_ENV, STATE_TABLE_NAME: 'test-table' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should retry when encountering ConditionalCheckFailedException and eventually succeed', async () => {
    const mockEvent: S3Event = {
      Records: [{ s3: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } } } as any],
    };

    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 100 });
    
    // The loop will execute twice.
    // 1st fetch: version is 1
    // 2nd fetch (after retry): version is 2
    ddbMock.on(GetCommand)
      .resolvesOnce({
        Item: { lastProcessedByte: 0, version: 1 }
      })
      .resolvesOnce({
        Item: { lastProcessedByte: 0, version: 2 }
      });

    const stream1 = new Readable({ read() { this.push(Buffer.from('1000\n')); this.push(null); } });
    const stream2 = new Readable({ read() { this.push(Buffer.from('1000\n')); this.push(null); } });
    
    s3Mock.on(GetObjectCommand)
      .resolvesOnce({ Body: stream1 as any })
      .resolvesOnce({ Body: stream2 as any });

    const occError = new ConditionalCheckFailedException({
      message: 'The conditional request failed',
      $metadata: {},
    });

    ddbMock.on(PutCommand)
      .rejectsOnce(occError)
      .resolvesOnce({});

    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    expect(ddbMock.commandCalls(GetCommand)).toHaveLength(2);
    expect(ddbMock.commandCalls(PutCommand)).toHaveLength(2);

    expect(consoleWarnSpy).toHaveBeenCalledWith('Race condition detected on attempt 1 for s3://test-bucket/test-file.txt. Retrying...');
    expect(consoleLogSpy).toHaveBeenCalledWith('Attempt 2 Successful. Current Live Average: 1000');

    consoleWarnSpy.mockRestore();
    consoleLogSpy.mockRestore();
  }, 10000); // 10 second timeout

  it('should throw an error after max retries are exceeded', async () => {
    const mockEvent: S3Event = {
      Records: [{ s3: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } } } as any],
    };

    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 100 });
    ddbMock.on(GetCommand).resolves({ Item: { lastProcessedByte: 0, version: 1 } });
    
    s3Mock.on(GetObjectCommand).callsFake(() => {
      return Promise.resolve({
        Body: new Readable({ read() { this.push(Buffer.from('1000\n')); this.push(null); } }) as any
      });
    });

    const occError = new ConditionalCheckFailedException({
      message: 'The conditional request failed',
      $metadata: {},
    });

    // Fail continually
    ddbMock.on(PutCommand).rejects(occError);

    const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();

    await expect(handler(mockEvent)).rejects.toThrow('Failed to update state for s3://test-bucket/test-file.txt after 3 attempts due to high concurrency.');

    expect(ddbMock.commandCalls(PutCommand)).toHaveLength(3);

    consoleWarnSpy.mockRestore();
  }, 10000); // 10 second timeout
});
