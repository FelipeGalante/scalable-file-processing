import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import * as readline from 'readline';
import { getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());

// Payload supplied by Step Functions ItemReader mapping over S3
interface ItemReaderPayload {
  Items: Array<{ Key: string; ETag: string; Size: number }>;
}

export const handler = async (event: ItemReaderPayload) => {
  // Extract bucket from env or event (ItemReader simplifies the payload)
  const bucket = process.env.DATA_BUCKET_NAME || event.Items[0].Key.split('/')[0]; // Simplify for example
  const key = event.Items[0].Key;

  console.log(`Mapping over: s3://${bucket}/${key}`);

  let sum = 0n;
  let count = 0n;

  try {
    const response = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

    const rl = readline.createInterface({
      input: response.Body as NodeJS.ReadableStream,
      crlfDelay: Infinity,
    });

    for await (const line of rl) {
      const trimmed = line.trim();
      if (trimmed) {
        sum += BigInt(trimmed);
        count += 1n;
      }
    }

    // Return the Map result.
    // CRITICAL: BigInt must be cast to String to survive JSON stringification across Step Functions.
    return {
      fileKey: key,
      sum: sum.toString(),
      count: count.toString(),
    };

  } catch (error) {
    console.error(`Error mapping file ${key}:`, error);
    throw error;
  }
};
