import {
  CreateBucketCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  CreateTableCommand,
  DynamoDBClient,
} from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { handler } from '../../src/deltaProcessor';

const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
const region = process.env.AWS_REGION || 'us-east-1';
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
};
const seedBucket = process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket';
const seedKey = `fixtures/massive-input-${process.env.INTEGRATION_FIXTURE_SIZE_GB || '5'}gb.ndjson`;

const s3 = new S3Client({ region, endpoint, forcePathStyle: true, credentials });
const ddbBase = new DynamoDBClient({ region, endpoint, credentials });
const ddb = DynamoDBDocumentClient.from(ddbBase);

async function ensureBucket(bucket: string) {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch {}
}

async function ensureStateTable(tableName: string) {
  try {
    await ddbBase.send(
      new CreateTableCommand({
        TableName: tableName,
        AttributeDefinitions: [{ AttributeName: 'fileKey', AttributeType: 'S' }],
        KeySchema: [{ AttributeName: 'fileKey', KeyType: 'HASH' }],
        BillingMode: 'PAY_PER_REQUEST',
      })
    );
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
    .slice(0, 300)
    .join('\n');
  await s3.send(new PutObjectCommand({ Bucket: targetBucket, Key: targetKey, Body: `${numbers}\n` }));
}

describe('LocalStack integration - phase2/01 deltaProcessor', () => {
  it('reads S3 delta and persists running state in DynamoDB', async () => {
    const bucket = `it-phase2-01-${Date.now()}`;
    const key = 'delta/live.txt';
    const tableName = `it-phase2-01-state-${Date.now()}`;
    process.env.STATE_TABLE_NAME = tableName;

    await ensureBucket(bucket);
    await ensureStateTable(tableName);
    await seedSmallObject(bucket, key);

    await handler({
      Records: [
        {
          s3: {
            bucket: { name: bucket },
            object: { key },
          },
        },
      ],
    } as any);

    const item = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { fileKey: `s3://${bucket}/${key}` },
      })
    );

    expect(item.Item).toBeDefined();
    expect(BigInt(item.Item!.runningCount)).toBeGreaterThan(0n);
  });
});
