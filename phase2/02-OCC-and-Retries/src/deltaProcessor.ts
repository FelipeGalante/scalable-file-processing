import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { S3Event } from 'aws-lambda';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());
const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));

// Maximum number of retries for Optimistic Locking
const MAX_RETRIES = 3;

export const handler = async (event: S3Event): Promise<void> => {
  const stateTableName = process.env.STATE_TABLE_NAME!;

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    const fullS3Path = `s3://${bucket}/${key}`;

    let attempt = 0;
    let success = false;

    while (attempt < MAX_RETRIES && !success) {
      attempt++;
      try {
        // 1. Get the current file size
        const headResponse = await s3Client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        const currentFileSize = headResponse.ContentLength || 0;

        // 2. Fetch the last known state & version from DynamoDB
        const stateResponse = await ddbClient.send(new GetCommand({
          TableName: stateTableName,
          Key: { fileKey: fullS3Path },
        }));

        const state = stateResponse.Item || {};
        const lastProcessedByte = state.lastProcessedByte || 0;
        const version = state.version || 0; // Retrieve the current version
        let runningSum = BigInt(state.runningSum || '0');
        let runningCount = BigInt(state.runningCount || '0');
        let residualString = state.residualString || '';

        if (currentFileSize <= lastProcessedByte) {
          console.log(`No new data for ${fullS3Path}. Last byte: ${lastProcessedByte}`);
          success = true; // Nothing to do, exit retry loop
          continue;
        }

        // 3. Fetch ONLY newly added bytes
        const getResponse = await s3Client.send(new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          Range: `bytes=${lastProcessedByte}-${currentFileSize - 1}`
        }));

        if (!getResponse.Body) throw new Error('Empty body returned from S3');

        // 4. Process the stream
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

        // 5. Save the new state back to DynamoDB with a ConditionExpression
        await ddbClient.send(new PutCommand({
          TableName: stateTableName,
          Item: {
            fileKey: fullS3Path,
            runningSum: runningSum.toString(),
            runningCount: runningCount.toString(),
            lastProcessedByte: currentFileSize,
            residualString: leftover,
            version: version + 1 // Increment version
          },
          // Ensure the version hasn't changed since we read it
          ConditionExpression: "attribute_not_exists(#v) OR #v = :expectedVersion",
          ExpressionAttributeNames: {
            "#v": "version"
          },
          ExpressionAttributeValues: {
            ":expectedVersion": version
          }
        }));

        // If PutCommand succeeds, the update is safely committed
        success = true;

        const average = runningCount > 0n ? runningSum / runningCount : 0n;
        console.log(`Attempt ${attempt} Successful. Current Live Average: ${average.toString()}`);

      } catch (error) {
        if (error instanceof ConditionalCheckFailedException) {
          console.warn(`Race condition detected on attempt ${attempt} for ${fullS3Path}. Retrying...`);
          // Exponential backoff could be added here before retrying
          await new Promise(resolve => setTimeout(resolve, Math.random() * 500 * attempt));
        } else {
          console.error(`Unexpected error processing ${fullS3Path}:`, error);
          throw error; // Rethrow non-race-condition errors
        }
      }
    }

    if (!success) {
      throw new Error(`Failed to update state for ${fullS3Path} after ${MAX_RETRIES} attempts due to high concurrency.`);
    }
  }
};
