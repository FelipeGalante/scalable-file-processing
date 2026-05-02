import { handler } from '../../src/deltaProcessor';
import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { S3Event } from 'aws-lambda';
import { Readable } from 'stream';

const s3Mock = mockClient(S3Client);
const ddbMock = mockClient(DynamoDBDocumentClient);

describe('Phase 2: Dynamic Growth deltaProcessor', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    ddbMock.reset();
    process.env = { ...OLD_ENV, STATE_TABLE_NAME: 'test-table' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should process new bytes and update state correctly', async () => {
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

    const mockEvent: S3Event = {
      Records: [{ s3: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } } } as any],
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    // Sum should be: 1000 (old) + 2000 + 3000 + 4000 = 10000
    // Count should be: 1 (old) + 1 + 1 + 1 = 4
    // Avg = 2500

    const putCalls = ddbMock.commandCalls(PutCommand);
    expect(putCalls).toHaveLength(1);
    
    const putArgs = putCalls[0].args[0].input.Item;
    expect(putArgs?.runningSum).toBe('10000');
    expect(putArgs?.runningCount).toBe('4');
    expect(putArgs?.lastProcessedByte).toBe(100);

    expect(consoleSpy).toHaveBeenCalledWith('--- INCREMENTAL PROCESSING COMPLETE ---');
    expect(consoleSpy).toHaveBeenCalledWith('Current Live Average: 2500');

    consoleSpy.mockRestore();
  });

  it('should ignore event if no new data has been added', async () => {
    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 50 });
    ddbMock.on(GetCommand).resolves({
      Item: {
        lastProcessedByte: 50,
      }
    });

    const mockEvent: S3Event = {
      Records: [{ s3: { bucket: { name: 'test-bucket' }, object: { key: 'test-file.txt' } } } as any],
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    // Ensure GetObject and PutCommand were NOT called
    expect(s3Mock.commandCalls(GetObjectCommand)).toHaveLength(0);
    expect(ddbMock.commandCalls(PutCommand)).toHaveLength(0);

    expect(consoleSpy).toHaveBeenCalledWith('No new data for s3://test-bucket/test-file.txt. Last byte: 50, Current size: 50');

    consoleSpy.mockRestore();
  });
});
