import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { S3Event } from 'aws-lambda';
import * as readline from 'readline';
import { getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    console.log(`Starting processing for s3://${bucket}/${key}`);

    try {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      const response = await s3Client.send(command);

      if (!response.Body) {
        throw new Error('S3 object body is empty.');
      }

      // Convert S3 ReadStream to Node.js Readline interface
      const rl = readline.createInterface({
        input: response.Body as NodeJS.ReadableStream,
        crlfDelay: Infinity, // Recognize all instances of CR LF as a single line break
      });

      let sum = 0n;
      let count = 0n;

      // Stream processing: minimal memory footprint
      for await (const line of rl) {
        const trimmedLine = line.trim();
        if (trimmedLine) {
          sum += BigInt(trimmedLine);
          count += 1n;
        }
      }

      if (count === 0n) {
        console.log(`File s3://${bucket}/${key} contained no valid numbers.`);
        return;
      }

      // Calculate average (Using division with BigInt truncates decimals,
      // which is fine for integer averages, or we can format it)
      const average = sum / count;

      console.log('--- PROCESSING COMPLETE ---');
      console.log(`Total Rows Processed: ${count}`);
      console.log(`Total Sum: ${sum}`);
      console.log(`Calculated Average: ${average}`);

    } catch (error) {
      console.error(`Error processing file s3://${bucket}/${key}:`, error);
      throw error;
    }
  }
};
