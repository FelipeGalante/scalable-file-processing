import { handler } from '../../src/heavyMapper';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { mockClient } from 'aws-sdk-client-mock';

const s3Mock = mockClient(S3Client);

describe('Phase 5: Heavy Mapper Boundary Resolution', () => {
  beforeEach(() => {
    s3Mock.reset();
  });

  it('should ignore the first partial line if starting mid-file', async () => {
    // Original: "1111\n2222\n3333\n4444\n"
    // Chunk 2. startByte = 5 (midway through "2222").
    // We fetch startByte - 1 (byte 4).
    const mockBytes = Buffer.from("2\n3333\n4444\n55"); // 55 is incomplete

    s3Mock.on(GetObjectCommand).resolves({
      Body: { transformToByteArray: async () => mockBytes } as any
    });

    const result = await handler({
      bucket: 'test',
      key: 'test.txt',
      startByte: 5,
      endByte: 14,
      residual: ''
    });

    // We process exactly: 3333 and 4444.
    // Sum = 7777, Count = 2
    expect(result.sum).toBe('7777');
    expect(result.count).toBe('2');
  });

  it('should include the first line if starting perfectly on a newline boundary', async () => {
    // We fetch startByte - 1. If it happens to be exactly '\n', we process immediately.
    const mockBytes = Buffer.from("\n2222\n3333\n");

    s3Mock.on(GetObjectCommand).resolves({
      Body: { transformToByteArray: async () => mockBytes } as any
    });

    const result = await handler({
      bucket: 'test', key: 'test.txt', startByte: 5, endByte: 14, residual: ''
    });

    // We process 2222 and 3333
    expect(result.sum).toBe('5555');
    expect(result.count).toBe('2');
  });
});
