import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { EventBridgeEvent } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const sqsClient = new SQSClient(getAwsClientConfig());

// Strongly typing the expected S3 EventBridge detail payload
interface S3EventBridgeDetail {
  bucket: { name: string };
  object: { key: string; size: number; etag: string };
}

export const handler = async (
  event: EventBridgeEvent<'Object Created', S3EventBridgeDetail>
): Promise<void> => {
  const queueUrl = process.env.FIFO_QUEUE_URL!;

  const bucketName = event.detail.bucket.name;
  const objectKey = event.detail.object.key;

  // Create a unique group ID based on the file name.
  // We URI decode it to handle any spaces or special characters correctly.
  const decodedKey = decodeURIComponent(objectKey.replace(/\+/g, ' '));
  const messageGroupId = `S3_${bucketName}_${decodedKey}`;

  console.log(`Dispatching event for file: ${decodedKey} to Group: ${messageGroupId}`);

  try {
    const command = new SendMessageCommand({
      QueueUrl: queueUrl,
      // We pass the entire EventBridge event down to the processor
      MessageBody: JSON.stringify(event),
      // This is the magic dynamically assigning sequence per-file
      MessageGroupId: messageGroupId,  
    });

    await sqsClient.send(command);
    console.log(`Successfully dispatched message for ${decodedKey}`);

  } catch (error) {
    console.error('Failed to dispatch message to SQS FIFO:', error);
    throw error;
  }
};
