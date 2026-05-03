import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SQSEvent } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3 = new S3Client(getS3ClientConfig());
const sqs = new SQSClient(getAwsClientConfig());

export const handler = async (event: SQSEvent) => {
  for (const record of event.Records) {
    const payload = JSON.parse(record.body);
    const { bucket, key, startByte, endByte, residual } = payload;

    // Fetch delta
    const getRes = await s3.send(new GetObjectCommand({
      Bucket: bucket, Key: key, Range: `bytes=${startByte}-${endByte}`
    }));

    let deltaSum = 0n;
    let deltaCount = 0n;
    let leftover = residual;

    for await (const chunk of getRes.Body as AsyncIterable<Buffer>) {
      const lines = (leftover + chunk.toString('utf-8')).split('\n');
      leftover = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          deltaSum += BigInt(trimmed);
          deltaCount += 1n;
        }
      }
    }

    // Send to Global Queue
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
