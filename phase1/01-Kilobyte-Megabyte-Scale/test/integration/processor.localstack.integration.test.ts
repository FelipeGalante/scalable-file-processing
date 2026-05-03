import {
  CreateBucketCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { handler } from '../../src/processor';

const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
const seedBucket = process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket';
const seedKey = `fixtures/massive-input-${process.env.INTEGRATION_FIXTURE_SIZE_GB || '5'}gb.ndjson`;

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  endpoint,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
  },
});

async function ensureBucket(bucket: string) {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch {
    // Bucket may already exist in LocalStack.
  }
}

async function writeSmallSeedSlice(bucket: string, key: string) {
  const source = await s3.send(
    new GetObjectCommand({
      Bucket: seedBucket,
      Key: seedKey,
      Range: 'bytes=0-8191',
    })
  );
  const body = (await source.Body?.transformToString()) || '';
  const lines = body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 200)
    .join('\n');
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: `${lines}\n` }));
}

describe('LocalStack integration - phase1/01 processor', () => {
  it('processes a LocalStack S3 object derived from the massive seeded fixture', async () => {
    const bucket = `it-phase1-01-${Date.now()}`;
    const key = 'input/numbers.txt';
    await ensureBucket(bucket);
    await writeSmallSeedSlice(bucket, key);

    await expect(
      handler({
        Records: [
          {
            s3: {
              bucket: { name: bucket },
              object: { key },
            },
          },
        ],
      } as any)
    ).resolves.toBeUndefined();
  });
});
