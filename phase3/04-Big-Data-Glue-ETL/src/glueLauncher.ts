import { GlueClient, StartJobRunCommand } from '@aws-sdk/client-glue';
import { EventBridgeEvent } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const glueClient = new GlueClient(getAwsClientConfig());

interface S3Detail {
  bucket: { name: string };
  object: { key: string };
}

export const handler = async (event: EventBridgeEvent<'Object Created', S3Detail>): Promise<void> => {
  const jobName = process.env.GLUE_JOB_NAME!;
  const destBucket = process.env.DEST_BUCKET_NAME!;

  const sourceBucket = event.detail.bucket.name;
  const sourceKey = event.detail.object.key;

  console.log(`Triggering Glue Job ${jobName} for s3://${sourceBucket}/${sourceKey}`);

  try {
    const command = new StartJobRunCommand({
      JobName: jobName,
      // Pass the specific file locations dynamically to the PySpark script
      Arguments: {
        '--SOURCE_BUCKET': sourceBucket,
        '--SOURCE_KEY': sourceKey,
        '--DEST_BUCKET': destBucket,
      },
    });

    const response = await glueClient.send(command);
    console.log(`Successfully started Glue Job Run. ID: ${response.JobRunId}`);

  } catch (error) {
    console.error('Failed to start AWS Glue job:', error);
    throw error;
  }
};
