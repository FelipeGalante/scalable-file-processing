import { CreateBucketCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { processConverterInput } from '../../src/processConverterInput';

const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
const region = process.env.AWS_REGION || 'us-east-1';
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
};

const s3 = new S3Client({ region, endpoint, forcePathStyle: true, credentials });

jest.setTimeout(15000);

async function ensureBucket(bucket: string) {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch {}
}

describe('LocalStack integration - phase3/03 converter', () => {
  it('converts seeded text data into parquet and writes processed object', async () => {
    const processedBucket = `it-phase3-03-processed-${Date.now()}`;
    const previousEnv = {
      LOCAL_AWS_ENDPOINT: process.env.LOCAL_AWS_ENDPOINT,
      AWS_REGION: process.env.AWS_REGION,
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
      PROCESSED_BUCKET_NAME: process.env.PROCESSED_BUCKET_NAME,
    };

    process.env.LOCAL_AWS_ENDPOINT = endpoint;
    process.env.AWS_REGION = region;
    process.env.AWS_ACCESS_KEY_ID = credentials.accessKeyId;
    process.env.AWS_SECRET_ACCESS_KEY = credentials.secretAccessKey;
    process.env.PROCESSED_BUCKET_NAME = processedBucket;

    try {
      await ensureBucket(processedBucket);

      await processConverterInput({
        rawBucket: 'converter-source-bucket',
        rawKey: 'incoming/seed.txt',
        processedBucket,
        lines: ['1', '2', '3', '4', '5'],
        s3Client: s3,
      });

      const outputKey = 'data/seed.parquet';
      const output = await s3.send(new HeadObjectCommand({ Bucket: processedBucket, Key: outputKey }));
      expect(output.ContentLength).toBeGreaterThan(0);
    } finally {
      process.env.LOCAL_AWS_ENDPOINT = previousEnv.LOCAL_AWS_ENDPOINT;
      process.env.AWS_REGION = previousEnv.AWS_REGION;
      process.env.AWS_ACCESS_KEY_ID = previousEnv.AWS_ACCESS_KEY_ID;
      process.env.AWS_SECRET_ACCESS_KEY = previousEnv.AWS_SECRET_ACCESS_KEY;
      process.env.PROCESSED_BUCKET_NAME = previousEnv.PROCESSED_BUCKET_NAME;
    }
  });
});
