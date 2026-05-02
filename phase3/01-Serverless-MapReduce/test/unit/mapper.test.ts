import { handler } from '../../src/mapper';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { mockClient } from 'aws-sdk-client-mock';
import { Readable } from 'stream';

const s3Mock = mockClient(S3Client);

describe('Phase 3: Serverless-MapReduce mapper', () => {
  beforeEach(() => {
    s3Mock.reset();
  });

  it('should map over an S3 file and return sum and count as strings', async () => {
    const mockData = Buffer.from('1000\n2000\n3000\n4000\n');
    const stream = new Readable({
      read() {
        this.push(mockData);
        this.push(null);
      }
    });

    s3Mock.on(GetObjectCommand).resolves({ Body: stream as any });

    const event = {
      Items: [{ Key: 'test-bucket/test-file.txt', ETag: '123', Size: 100 }]
    };

    const result = await handler(event);

    expect(result.fileKey).toBe('test-bucket/test-file.txt');
    expect(result.sum).toBe('10000');
    expect(result.count).toBe('4');
  });
});
