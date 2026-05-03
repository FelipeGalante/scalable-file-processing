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
import {
  CreateQueueCommand,
  ReceiveMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';
import { handler as routerHandler } from '../../src/router';
import { handler as fastProcessorHandler } from '../../src/fastProcessor';
import { handler as globalAggregatorHandler } from '../../src/globalAggregator';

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
const sqs = new SQSClient({ region, endpoint, credentials });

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
        AttributeDefinitions: [
          { AttributeName: 'pk', AttributeType: 'S' },
          { AttributeName: 'sk', AttributeType: 'S' },
        ],
        KeySchema: [
          { AttributeName: 'pk', KeyType: 'HASH' },
          { AttributeName: 'sk', KeyType: 'RANGE' },
        ],
        BillingMode: 'PAY_PER_REQUEST',
      })
    );
  } catch {}
}

async function createFifoQueue(name: string) {
  const res = await sqs.send(
    new CreateQueueCommand({
      QueueName: name,
      Attributes: {
        FifoQueue: 'true',
        ContentBasedDeduplication: 'true',
      },
    })
  );
  return res.QueueUrl!;
}

async function createStandardQueue(name: string) {
  const res = await sqs.send(new CreateQueueCommand({ QueueName: name }));
  return res.QueueUrl!;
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

describe('LocalStack integration - phase5/01 adaptive routing fast lane', () => {
  it('routes a small seeded delta to fast lane and updates global aggregate', async () => {
    const bucket = `it-phase5-01-${Date.now()}`;
    const key = 'delta/live.txt';
    const tableName = `it-phase5-01-state-${Date.now()}`;
    const fastQueueUrl = await createFifoQueue(`it-phase5-01-fast-${Date.now()}.fifo`);
    const globalQueueUrl = await createStandardQueue(`it-phase5-01-global-${Date.now()}`);

    process.env.STATE_TABLE_NAME = tableName;
    process.env.FAST_LANE_QUEUE_URL = fastQueueUrl;
    process.env.GLOBAL_DELTA_QUEUE_URL = globalQueueUrl;
    process.env.HEAVY_LANE_SFN_ARN = 'arn:aws:states:us-east-1:000000000000:stateMachine:dummy';

    await ensureBucket(bucket);
    await ensureStateTable(tableName);
    await seedSmallObject(bucket, key);

    await routerHandler({
      source: 'aws.s3',
      detail: {
        bucket: { name: bucket },
        object: { key },
      },
    } as any);

    const fastMsg = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: fastQueueUrl,
        MaxNumberOfMessages: 1,
        WaitTimeSeconds: 1,
      })
    );
    expect(fastMsg.Messages?.length).toBeGreaterThan(0);

    await fastProcessorHandler({
      Records: [
        {
          body: fastMsg.Messages![0].Body!,
          messageId: fastMsg.Messages![0].MessageId || `fast-${Date.now()}`,
        },
      ],
    } as any);

    const globalMsg = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: globalQueueUrl,
        MaxNumberOfMessages: 1,
        WaitTimeSeconds: 1,
      })
    );
    expect(globalMsg.Messages?.length).toBeGreaterThan(0);

    await globalAggregatorHandler({
      Records: [
        {
          body: globalMsg.Messages![0].Body!,
          messageId: globalMsg.Messages![0].MessageId || `global-${Date.now()}`,
        },
      ],
    } as any);

    const state = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { pk: 'GLOBAL#AVERAGE', sk: 'STATE' },
      })
    );
    expect(state.Item).toBeDefined();
    expect(BigInt(state.Item!.globalCount)).toBeGreaterThan(0n);
  });
});
