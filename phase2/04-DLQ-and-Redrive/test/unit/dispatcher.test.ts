import { handler } from '../../src/dispatcher';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { mockClient } from 'aws-sdk-client-mock';
import { EventBridgeEvent } from 'aws-lambda';

const sqsMock = mockClient(SQSClient);

describe('Phase 2: EventBridge-SQS-FIFO dispatcher', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    sqsMock.reset();
    process.env = { ...OLD_ENV, FIFO_QUEUE_URL: 'https://sqs.mock.url/fifo' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should dispatch S3 EventBridge event to SQS FIFO with correct MessageGroupId', async () => {
    sqsMock.on(SendMessageCommand).resolves({});

    const mockEvent: EventBridgeEvent<'Object Created', { bucket: { name: string }, object: { key: string, size: number, etag: string } }> = {
      version: '0',
      id: '1',
      'detail-type': 'Object Created',
      source: 'aws.s3',
      account: '123456789012',
      time: new Date().toISOString(),
      region: 'us-east-1',
      resources: [],
      detail: {
        bucket: { name: 'test-bucket' },
        object: { key: 'folder/test+file%20name.txt', size: 100, etag: '123' }
      }
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    const calls = sqsMock.commandCalls(SendMessageCommand);
    expect(calls).toHaveLength(1);
    
    const args = calls[0].args[0].input;
    expect(args.QueueUrl).toBe('https://sqs.mock.url/fifo');
    expect(args.MessageGroupId).toBe('S3_test-bucket_folder/test file name.txt'); // Decoded correctly
    expect(args.MessageBody).toBe(JSON.stringify(mockEvent));

    expect(consoleSpy).toHaveBeenCalledWith('Dispatching event for file: folder/test file name.txt to Group: S3_test-bucket_folder/test file name.txt');
    expect(consoleSpy).toHaveBeenCalledWith('Successfully dispatched message for folder/test file name.txt');

    consoleSpy.mockRestore();
  });
});
