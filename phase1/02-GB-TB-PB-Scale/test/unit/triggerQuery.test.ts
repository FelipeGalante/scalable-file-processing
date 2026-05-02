import { handler } from '../../src/triggerQuery';
import { AthenaClient, StartQueryExecutionCommand } from '@aws-sdk/client-athena';
import { mockClient } from 'aws-sdk-client-mock';
import { S3Event } from 'aws-lambda';

const athenaMock = mockClient(AthenaClient);

describe('Phase 1: GB-TB-PB-Scale triggerQuery', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    athenaMock.reset();
    process.env = { ...OLD_ENV }; // Make a copy
    process.env.DATABASE_NAME = 'test_db';
    process.env.TABLE_NAME = 'test_table';
    process.env.RESULTS_BUCKET = 's3://test-results-bucket/';
  });

  afterAll(() => {
    process.env = OLD_ENV; // Restore old environment
  });

  it('should successfully trigger an Athena query', async () => {
    athenaMock.on(StartQueryExecutionCommand).resolves({
      QueryExecutionId: '12345-abcde',
    });

    const mockEvent: S3Event = {
      Records: [
        {
          s3: {
            bucket: { name: 'test-bucket' },
            object: { key: 'test-file.txt' },
          },
        } as any,
      ],
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    const calls = athenaMock.commandCalls(StartQueryExecutionCommand);
    expect(calls).toHaveLength(1);
    
    const args = calls[0].args[0].input;
    expect(args.QueryString).toBe('SELECT AVG(val) as average_value FROM test_db.test_table');
    expect(args.ResultConfiguration?.OutputLocation).toBe('s3://test-results-bucket/');

    expect(consoleSpy).toHaveBeenCalledWith('Started Athena query execution. Execution ID: 12345-abcde');
    consoleSpy.mockRestore();
  });
});
