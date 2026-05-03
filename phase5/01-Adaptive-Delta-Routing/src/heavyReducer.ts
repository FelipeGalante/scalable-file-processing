import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { getAwsClientConfig, getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());
const sqsClient = new SQSClient(getAwsClientConfig());

interface HeavyReducerInput {
  fileKey: string; 
  ResultWriterDetails: {
    Bucket: string;
    Key: string;
  };
}

interface SfnManifest {
  DestinationBucket: string;
  ResultFiles: {
    SUCCEEDED: Array<{ Key: string; Size: number }>;
    FAILED: Array<{ Key: string; Size: number }>;
  };
}

export const handler = async (event: HeavyReducerInput): Promise<void> => {
  const manifestBucket = event.ResultWriterDetails.Bucket;
  const manifestKey = event.ResultWriterDetails.Key;
  const originalFileKey = event.fileKey;

  try {
    const manifestRes = await s3Client.send(new GetObjectCommand({
      Bucket: manifestBucket,
      Key: manifestKey,
    }));

    const manifestBody = await manifestRes.Body?.transformToString();
    if (!manifestBody) throw new Error('Manifest file is empty.');

    const manifest: SfnManifest = JSON.parse(manifestBody);

    let totalDeltaSum = 0n;
    let totalDeltaCount = 0n;

    for (const successFile of manifest.ResultFiles.SUCCEEDED) {
      const resultRes = await s3Client.send(new GetObjectCommand({
        Bucket: manifestBucket,
        Key: successFile.Key,
      }));

      const resultBody = await resultRes.Body?.transformToString();
      if (!resultBody) continue;

      const executions = JSON.parse(resultBody);

      for (const execution of executions) {
        const output = JSON.parse(execution.Output);

        totalDeltaSum += BigInt(output.sum);
        totalDeltaCount += BigInt(output.count);
      }
    }

    if (totalDeltaCount > 0n) {
      await sqsClient.send(new SendMessageCommand({
        QueueUrl: process.env.GLOBAL_DELTA_QUEUE_URL!,
        MessageBody: JSON.stringify({
          fileKey: originalFileKey,
          deltaSum: totalDeltaSum.toString(),
          deltaCount: totalDeltaCount.toString(),
        })
      }));
    }
  } catch (error) {
    console.error('Error reducing map results:', error);
    throw error;
  }
};
