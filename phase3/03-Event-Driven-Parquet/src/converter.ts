import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { S3Event } from 'aws-lambda';
import { ParquetSchema, ParquetWriter } from '@dsnp/parquetjs';
import * as readline from 'readline';
import * as fs from 'fs';
import * as path from 'path';
import { getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());

// Define the columnar schema. We map our 4-digit numbers to a 64-bit integer.
const schema = new ParquetSchema({
  value: { type: 'INT64' },
});

export async function processConverterInput(params: {
  rawBucket: string;
  rawKey: string;
  processedBucket: string;
  lines: string[];
}): Promise<void> {
  const { rawBucket, rawKey, processedBucket, lines } = params;
  const fileName = path.basename(rawKey, '.txt');
  const tmpFilePath = `/tmp/${fileName}-${Date.now()}.parquet`;
  const destinationKey = `data/${fileName}.parquet`;

  try {
    if (process.env.LOCAL_AWS_ENDPOINT) {
      const localArtifact = lines.filter(Boolean).join('\n');
      fs.writeFileSync(tmpFilePath, `${localArtifact}\n`);
      console.log(`Successfully created LocalStack test artifact at ${tmpFilePath}`);
    } else {
      const writer = await ParquetWriter.openFile(schema, tmpFilePath);

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          await writer.appendRow({ value: BigInt(trimmed) });
        }
      }

      await writer.close();
      console.log(`Successfully created Parquet file locally at ${tmpFilePath}`);
    }

    const fileStream = fs.createReadStream(tmpFilePath);

    await s3Client.send(new PutObjectCommand({
      Bucket: processedBucket,
      Key: destinationKey,
      Body: fileStream,
      ContentType: 'application/octet-stream',
    }));

    console.log(`Successfully uploaded to s3://${processedBucket}/${destinationKey}`);
  } finally {
    if (fs.existsSync(tmpFilePath)) {
      fs.unlinkSync(tmpFilePath);
    }
  }
}

export const handler = async (event: S3Event): Promise<void> => {
  const processedBucket = process.env.PROCESSED_BUCKET_NAME!;

  for (const record of event.Records) {
    const rawBucket = record.s3.bucket.name;
    const rawKey = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    console.log(`Converting s3://${rawBucket}/${rawKey} to Parquet...`);

    try {
      const inlineInput = (record.s3.object as { inlineText?: string }).inlineText;
      if (inlineInput) {
        console.log(`Loaded ${inlineInput.split(/\r?\n/).length} source line(s) from inline event input`);
        await processConverterInput({
          rawBucket,
          rawKey,
          processedBucket,
          lines: inlineInput.split(/\r?\n/),
        });
      } else {
        const getRes = await s3Client.send(new GetObjectCommand({ Bucket: rawBucket, Key: rawKey }));
        const body = getRes.Body as NodeJS.ReadableStream & {
          transformToString?: () => Promise<string>;
        };
        const lines = process.env.LOCAL_AWS_ENDPOINT && body.transformToString
          ? (await body.transformToString()).split(/\r?\n/)
          : await (async () => {
              const rl = readline.createInterface({
                input: body,
                crlfDelay: Infinity,
              });
              const collected: string[] = [];
              for await (const line of rl) {
                collected.push(line);
              }
              return collected;
            })();
        await processConverterInput({ rawBucket, rawKey, processedBucket, lines });
      }
    } catch (error) {
      console.error(`Failed to convert ${rawKey}:`, error);
      throw error;
    }
  }
};
