import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ParquetSchema, ParquetWriter } from '@dsnp/parquetjs';
import * as fs from 'fs';
import * as path from 'path';
import { getS3ClientConfig } from './awsClientConfig';

const schema = new ParquetSchema({
  value: { type: 'INT64' },
});

export async function processConverterInput(params: {
  rawBucket: string;
  rawKey: string;
  processedBucket: string;
  lines: string[];
  s3Client?: S3Client;
}): Promise<void> {
  const { rawKey, processedBucket, lines } = params;
  const s3Client = params.s3Client ?? new S3Client(getS3ClientConfig());
  const fileName = path.basename(rawKey, '.txt');
  const tmpFilePath = `/tmp/${fileName}-${Date.now()}.parquet`;
  const destinationKey = `data/${fileName}.parquet`;

  try {
    if (process.env.LOCAL_AWS_ENDPOINT) {
      const localArtifact = lines.filter(Boolean).join('\n');
      fs.writeFileSync(tmpFilePath, `${localArtifact}\n`);
    } else {
      const writer = await ParquetWriter.openFile(schema, tmpFilePath);

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          await writer.appendRow({ value: BigInt(trimmed) });
        }
      }

      await writer.close();
    }

    const body = params.s3Client ? fs.readFileSync(tmpFilePath) : fs.createReadStream(tmpFilePath);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: processedBucket,
        Key: destinationKey,
        Body: body,
        ContentType: 'application/octet-stream',
      })
    );
  } finally {
    if (fs.existsSync(tmpFilePath)) {
      fs.unlinkSync(tmpFilePath);
    }
  }
}
