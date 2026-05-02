import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { EventBridgeEvent } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const sqsClient = new SQSClient(getAwsClientConfig());

interface S3EventBridgeDetail {
  bucket: { name: string };
  object: { key: string };
}

export const handler = async (
  event: EventBridgeEvent<'Object Created', S3EventBridgeDetail>
): Promise<void> => {
  const queueUrl = process.env.FIFO_QUEUE_URL!;

  const bucketName = event.detail.bucket.name;
  const objectKey = event.detail.object.key;
  const decodedKey = decodeURIComponent(objectKey.replace(/\+/g, ' '));
  
  // Isolate by file
  const messageGroupId = `S3_${bucketName}_${decodedKey}`;

  try {
    await sqsClient.send(new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: JSON.stringify(event),
      MessageGroupId: messageGroupId,  
    }));
  } catch (error) {
    console.error('Failed to dispatch to SQS FIFO:', error);
    throw error;
  }
};
