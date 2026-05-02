import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SQSEvent } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());
const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));

export const handler = async (event: SQSEvent): Promise<void> => {
  const stateTableName = process.env.STATE_TABLE_NAME!;

  for (const record of event.Records) {
    // 1. Unwrap the EventBridge payload from the SQS Message Body
    const eventBridgePayload = JSON.parse(record.body);

    // Safety check in case of unexpected messages
    if (eventBridgePayload.source !== 'aws.s3') {
      console.log('Not an S3 event, skipping.');
      continue;
    }

    // EventBridge uses a different schema than standard S3 Event Notifications
    const bucket = eventBridgePayload.detail.bucket.name;
    const key = eventBridgePayload.detail.object.key;
    const fullS3Path = `s3://${bucket}/${key}`;

    try {
      // 2. Fetch the current file size
      const headResponse = await s3Client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const currentFileSize = headResponse.ContentLength || 0;

      // 3. Fetch the last known state from DynamoDB
      const stateResponse = await ddbClient.send(new GetCommand({
        TableName: stateTableName,
        Key: { fileKey: fullS3Path },
      }));

      const state = stateResponse.Item || {};
      const lastProcessedByte = state.lastProcessedByte || 0;
      let runningSum = BigInt(state.runningSum || '0');
      let runningCount = BigInt(state.runningCount || '0');
      let residualString = state.residualString || '';

      if (currentFileSize <= lastProcessedByte) {
        console.log(`No new data for ${fullS3Path}. Last byte: ${lastProcessedByte}`);
        continue; // SQS will mark this message as successfully processed and move to the next
      }

      console.log(`Processing delta for ${fullS3Path}. Bytes: ${lastProcessedByte} to ${currentFileSize - 1}`);

      // 4. Fetch newly added bytes
      const getResponse = await s3Client.send(new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        Range: `bytes=${lastProcessedByte}-${currentFileSize - 1}`
      }));

      if (!getResponse.Body) throw new Error('Empty body returned from S3');

      // 5. Process the stream
      let leftover = residualString;
      for await (const chunk of getResponse.Body as AsyncIterable<Buffer>) {
        const text = chunk.toString('utf-8');
        const lines = (leftover + text).split('\n');
        leftover = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed) {
            runningSum += BigInt(trimmed);
            runningCount += 1n;
          }
        }
      }

      // 6. Save the new state back to DynamoDB (No optimistic locking needed anymore!)
      await ddbClient.send(new PutCommand({
        TableName: stateTableName,
        Item: {
          fileKey: fullS3Path,
          runningSum: runningSum.toString(),
          runningCount: runningCount.toString(),
          lastProcessedByte: currentFileSize,
          residualString: leftover
        }
      }));

      const average = runningCount > 0n ? runningSum / runningCount : 0n;
      console.log(`Delta Processed successfully. Current Live Average: ${average.toString()}`);

    } catch (error) {
      console.error(`Error processing delta for ${fullS3Path}:`, error);
      // Throwing the error ensures the message goes back to the SQS queue for a retry
      // or to a Dead Letter Queue (DLQ) if maximum retries are exceeded.
      throw error;
    }
  }
};
