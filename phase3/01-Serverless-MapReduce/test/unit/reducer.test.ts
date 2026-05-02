import { handler } from '../../src/reducer';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { mockClient } from 'aws-sdk-client-mock';

const s3Mock = mockClient(S3Client);

describe('Phase 3: Serverless-MapReduce reducer', () => {
  beforeEach(() => {
    s3Mock.reset();
  });

  it('should aggregate map results and calculate global average', async () => {
    // 1. Mock the manifest fetch
    s3Mock.on(GetObjectCommand, { Key: 'map-results/manifest.json' }).resolvesOnce({
      Body: {
        transformToString: async () => JSON.stringify([
          { Output: JSON.stringify({ sum: '10000', count: '4' }) },
          { Output: JSON.stringify({ sum: '20000', count: '6' }) },
        ])
      } as any
    });

    const event = {
      ResultWriterDetails: {
        Bucket: 'results-bucket',
        Key: 'map-results/manifest.json'
      }
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    const result = await handler(event);

    // Total sum = 30000, Total count = 10, Avg = 3000
    expect(result.globalAverage).toBe('3000');
    expect(result.totalFiles).toBe(2);

    expect(consoleSpy).toHaveBeenCalledWith('--- MAP REDUCE COMPLETE ---');
    expect(consoleSpy).toHaveBeenCalledWith('Global Average: 3000');

    consoleSpy.mockRestore();
  });
});
