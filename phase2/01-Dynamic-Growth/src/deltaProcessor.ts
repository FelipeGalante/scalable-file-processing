import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { S3Event } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());
const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));

export const handler = async (event: S3Event): Promise<void> => {
  const stateTableName = process.env.STATE_TABLE_NAME!;

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    const fullS3Path = `s3://${bucket}/${key}`;

    try {
      // 1. Get the current file size
      const headResponse = await s3Client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const currentFileSize = headResponse.ContentLength || 0;

      // 2. Fetch the last known state from DynamoDB
      const stateResponse = await ddbClient.send(new GetCommand({
        TableName: stateTableName,
        Key: { fileKey: fullS3Path },
      }));

      const state = stateResponse.Item || {};
      const lastProcessedByte = state.lastProcessedByte || 0;
      let runningSum = BigInt(state.runningSum || '0');
      let runningCount = BigInt(state.runningCount || '0');
      let residualString = state.residualString || ''; // Holds cut-off numbers from byte boundaries

      // If no new data has been added, exit early
      if (currentFileSize <= lastProcessedByte) {
        console.log(`No new data for ${fullS3Path}. Last byte: ${lastProcessedByte}, Current size: ${currentFileSize}`);
        continue;
      }

      console.log(`Processing delta for ${fullS3Path}. Bytes: ${lastProcessedByte} to ${currentFileSize - 1}`);

      // 3. Fetch ONLY the newly added bytes using the HTTP Range header
      const getResponse = await s3Client.send(new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        Range: `bytes=${lastProcessedByte}-${currentFileSize - 1}`
      }));

      if (!getResponse.Body) throw new Error('Empty body returned from S3');

      // 4. Process the stream chunk by chunk
      let leftover = residualString;

      for await (const chunk of getResponse.Body as AsyncIterable<Buffer>) {
        const text = chunk.toString('utf-8');
        // Prepend any leftover string from the previous chunk/execution
        const lines = (leftover + text).split('\n');

        // The very last element might be incomplete, save it for the next chunk or execution
        leftover = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed) {
            runningSum += BigInt(trimmed);
            runningCount += 1n;
          }
        }
      }

      // 5. Calculate Running Average
      const average = runningCount > 0n ? runningSum / runningCount : 0n;

      console.log('--- INCREMENTAL PROCESSING COMPLETE ---');
      console.log(`Delta Processed.`);
      console.log(`Total Running Sum: ${runningSum.toString()}`);
      console.log(`Total Running Count: ${runningCount.toString()}`);
      console.log(`Current Live Average: ${average.toString()}`);

      // 6. Save the new state back to DynamoDB
      await ddbClient.send(new PutCommand({
        TableName: stateTableName,
        Item: {
          fileKey: fullS3Path,
          runningSum: runningSum.toString(),   // Stored as string to prevent precision loss
          runningCount: runningCount.toString(),
          lastProcessedByte: currentFileSize,  // Mark exactly where we stopped
          residualString: leftover             // Save any incomplete line for next time
        }
      }));

    } catch (error) {
      console.error(`Error processing delta for ${fullS3Path}:`, error);
      throw error;
    }
  }
};
