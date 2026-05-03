import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';

const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
const region = process.env.AWS_REGION || 'us-east-1';
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
};
const seedBucket = process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket';
const seedKey = `fixtures/massive-input-${process.env.INTEGRATION_FIXTURE_SIZE_GB || '5'}gb.ndjson`;

const s3 = new S3Client({ region, endpoint, forcePathStyle: true, credentials });

describe('LocalStack integration - phase3/06 seeded fixture access', () => {
  it('reads a range from the massive seeded object', async () => {
    const response = await s3.send(
      new GetObjectCommand({
        Bucket: seedBucket,
        Key: seedKey,
        Range: 'bytes=0-4095',
      })
    );
    const body = (await response.Body?.transformToString()) || '';
    const firstLine = body.split('\n').find((line) => line.trim().length > 0);
    expect(firstLine).toBeDefined();
    expect(/^\d+$/.test(firstLine!)).toBe(true);
  });
});
