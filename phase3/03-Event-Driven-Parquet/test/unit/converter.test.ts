import { handler } from '../../src/converter';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { mockClient } from 'aws-sdk-client-mock';
import { S3Event } from 'aws-lambda';
import { Readable } from 'stream';
import * as fs from 'fs';

// Mock parquetjs to prevent I/O hanging
jest.mock('@dsnp/parquetjs', () => {
  return {
    ParquetSchema: jest.fn(),
    ParquetWriter: {
      openFile: jest.fn().mockResolvedValue({
        appendRow: jest.fn().mockResolvedValue(true),
        close: jest.fn().mockResolvedValue(true)
      })
    }
  };
});

const s3Mock = mockClient(S3Client);

describe('Phase 3: Event-Driven-Parquet converter', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    s3Mock.reset();
    process.env = { ...OLD_ENV, PROCESSED_BUCKET_NAME: 'processed-bucket' };
    jest.spyOn(fs, 'createReadStream').mockImplementation(() => {
      return new Readable({ read() { this.push(null); } }) as any;
    });
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    jest.spyOn(fs, 'unlinkSync').mockImplementation();
  });

  afterAll(() => {
    process.env = OLD_ENV;
    jest.restoreAllMocks();
  });

  it('should convert an S3 text file to Parquet and upload it', async () => {
    const mockData = Buffer.from('1000\n2000\n3000\n');
    const stream = new Readable({
      read() {
        this.push(mockData);
        this.push(null);
      }
    });

    s3Mock.on(GetObjectCommand).resolves({ Body: stream as any });
    s3Mock.on(PutObjectCommand).resolves({});

    const event: S3Event = {
      Records: [{
        s3: {
          bucket: { name: 'raw-bucket' },
          object: { key: 'test-file.txt' }
        }
      } as any]
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(event);

    const getCalls = s3Mock.commandCalls(GetObjectCommand);
    expect(getCalls).toHaveLength(1);

    const putCalls = s3Mock.commandCalls(PutObjectCommand);
    expect(putCalls).toHaveLength(1);

    const putArgs = putCalls[0].args[0].input;
    expect(putArgs.Bucket).toBe('processed-bucket');
    expect(putArgs.Key).toBe('data/test-file.parquet');
    expect(putArgs.ContentType).toBe('application/octet-stream');

    expect(consoleSpy).toHaveBeenCalledWith('Converting s3://raw-bucket/test-file.txt to Parquet...');
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Successfully created Parquet file locally at /tmp/test-file-'));

    consoleSpy.mockRestore();
  });
});
