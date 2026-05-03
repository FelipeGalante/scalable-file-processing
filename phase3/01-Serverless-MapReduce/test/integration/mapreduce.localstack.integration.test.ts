import {
  CreateBucketCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { handler as mapperHandler } from '../../src/mapper';
import { handler as reducerHandler } from '../../src/reducer';

const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
const region = process.env.AWS_REGION || 'us-east-1';
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
};
const seedBucket = process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket';
const seedKey = `fixtures/massive-input-${process.env.INTEGRATION_FIXTURE_SIZE_GB || '5'}gb.ndjson`;

const s3 = new S3Client({ region, endpoint, forcePathStyle: true, credentials });

async function ensureBucket(bucket: string) {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch {}
}

async function seedSmallObject(targetBucket: string, targetKey: string) {
  const source = await s3.send(
    new GetObjectCommand({ Bucket: seedBucket, Key: seedKey, Range: 'bytes=0-8191' })
  );
  const body = (await source.Body?.transformToString()) || '';
  const numbers = body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 200)
    .join('\n');
  await s3.send(new PutObjectCommand({ Bucket: targetBucket, Key: targetKey, Body: `${numbers}\n` }));
}

describe('LocalStack integration - phase3/01 map-reduce', () => {
  it('runs mapper against seeded S3 data and reduces manifest outputs', async () => {
    const bucket = `it-phase3-01-${Date.now()}`;
    const key = 'map/input.txt';
    process.env.DATA_BUCKET_NAME = bucket;

    await ensureBucket(bucket);
    await seedSmallObject(bucket, key);

    const mapResult = await mapperHandler({ Items: [{ Key: key, ETag: 'seed', Size: 123 }] } as any);
    expect(BigInt(mapResult.count)).toBeGreaterThan(0n);

    const manifestKey = `manifests/result-${Date.now()}.json`;
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: manifestKey,
        Body: JSON.stringify([{ Output: JSON.stringify({ sum: mapResult.sum, count: mapResult.count }) }]),
      })
    );

    const reduceResult = await reducerHandler({
      ResultWriterDetails: { Bucket: bucket, Key: manifestKey },
    } as any);

    expect(Number(reduceResult.totalFiles)).toBe(1);
    expect(BigInt(reduceResult.globalAverage)).toBeGreaterThanOrEqual(0n);
  });
});
