import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SQSEvent } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3 = new S3Client(getS3ClientConfig());
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));
const sqs = new SQSClient(getAwsClientConfig());

export const handler = async (event: SQSEvent) => {
  for (const record of event.Records) {
    const payload = JSON.parse(record.body);
    const bucket = payload.detail.bucket.name;
    const key = payload.detail.object.key;
    const filePk = `FILE#s3://${bucket}/${key}`;

    // 1. Check current size & fetch file state
    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    const currentSize = head.ContentLength || 0;

    const stateRes = await ddb.send(new GetCommand({
      TableName: process.env.STATE_TABLE_NAME!,
      Key: { pk: filePk, sk: 'STATE' },
    }));

    const state = stateRes.Item || {};
    const lastByte = state.lastProcessedByte || 0;
    let residual = state.residualString || '';

    if (currentSize <= lastByte) continue;

    // 2. Fetch new bytes & calculate DELTA
    const getRes = await s3.send(new GetObjectCommand({
      Bucket: bucket, Key: key, Range: `bytes=${lastByte}-${currentSize - 1}`
    }));

    let deltaSum = 0n;
    let deltaCount = 0n;

    for await (const chunk of getRes.Body as AsyncIterable<Buffer>) {
      const lines = (residual + chunk.toString('utf-8')).split('\n');
      residual = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          deltaSum += BigInt(trimmed);
          deltaCount += 1n;
        }
      }
    }

    // 3. Save new File State
    await ddb.send(new PutCommand({
      TableName: process.env.STATE_TABLE_NAME!,
      Item: {
        pk: filePk,
        sk: 'STATE',
        lastProcessedByte: currentSize,
        residualString: residual,
      }
    }));

    // 4. Send the Delta to the Global Aggregator Queue
    if (deltaCount > 0n) {
      await sqs.send(new SendMessageCommand({
        QueueUrl: process.env.GLOBAL_DELTA_QUEUE_URL!,
        MessageBody: JSON.stringify({
          fileKey: key,
          deltaSum: deltaSum.toString(),
          deltaCount: deltaCount.toString(),
        })
      }));
    }
  }
};
