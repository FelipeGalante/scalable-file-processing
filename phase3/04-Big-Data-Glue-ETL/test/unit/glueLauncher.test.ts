import { handler } from '../../src/glueLauncher';
import { GlueClient, StartJobRunCommand } from '@aws-sdk/client-glue';
import { mockClient } from 'aws-sdk-client-mock';
import { EventBridgeEvent } from 'aws-lambda';

const glueMock = mockClient(GlueClient);

describe('Phase 3: Big-Data-Glue-ETL glueLauncher', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    glueMock.reset();
    process.env = { ...OLD_ENV, GLUE_JOB_NAME: 'test-glue-job', DEST_BUCKET_NAME: 'test-dest-bucket' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('should successfully trigger an AWS Glue Job with correct arguments', async () => {
    glueMock.on(StartJobRunCommand).resolves({
      JobRunId: 'jr_123456789',
    });

    const mockEvent: EventBridgeEvent<'Object Created', { bucket: { name: string }, object: { key: string } }> = {
      version: '0',
      id: '1',
      'detail-type': 'Object Created',
      source: 'aws.s3',
      account: '123456789012',
      time: new Date().toISOString(),
      region: 'us-east-1',
      resources: [],
      detail: {
        bucket: { name: 'source-bucket' },
        object: { key: 'data.txt' }
      }
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    const calls = glueMock.commandCalls(StartJobRunCommand);
    expect(calls).toHaveLength(1);
    
    const args = calls[0].args[0].input;
    expect(args.JobName).toBe('test-glue-job');
    expect(args.Arguments?.['--SOURCE_BUCKET']).toBe('source-bucket');
    expect(args.Arguments?.['--SOURCE_KEY']).toBe('data.txt');
    expect(args.Arguments?.['--DEST_BUCKET']).toBe('test-dest-bucket');

    expect(consoleSpy).toHaveBeenCalledWith('Triggering Glue Job test-glue-job for s3://source-bucket/data.txt');
    expect(consoleSpy).toHaveBeenCalledWith('Successfully started Glue Job Run. ID: jr_123456789');

    consoleSpy.mockRestore();
  });
});
