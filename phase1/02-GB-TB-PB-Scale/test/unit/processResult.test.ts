import { handler } from '../../src/processResult';
import { AthenaClient, GetQueryResultsCommand } from '@aws-sdk/client-athena';
import { mockClient } from 'aws-sdk-client-mock';
import { EventBridgeEvent } from 'aws-lambda';

const athenaMock = mockClient(AthenaClient);

describe('Phase 1: GB-TB-PB-Scale processResult', () => {
  beforeEach(() => {
    athenaMock.reset();
  });

  it('should process successful Athena query results', async () => {
    athenaMock.on(GetQueryResultsCommand).resolves({
      ResultSet: {
        Rows: [
          { Data: [{ VarCharValue: 'average_value' }] }, // Header row
          { Data: [{ VarCharValue: '5555.55' }] }        // Data row
        ]
      }
    });

    const mockEvent: EventBridgeEvent<'Athena Query State Change', { queryExecutionId: string, currentState: string }> = {
      version: '0',
      id: '1',
      'detail-type': 'Athena Query State Change',
      source: 'aws.athena',
      account: '123456789012',
      time: new Date().toISOString(),
      region: 'us-east-1',
      resources: [],
      detail: {
        queryExecutionId: '12345-abcde',
        currentState: 'SUCCEEDED'
      }
    };

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    const calls = athenaMock.commandCalls(GetQueryResultsCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input.QueryExecutionId).toBe('12345-abcde');

    expect(consoleSpy).toHaveBeenCalledWith('--- MASSIVE DATA PROCESSING COMPLETE ---');
    expect(consoleSpy).toHaveBeenCalledWith('Calculated Average (across GB/TB/PB of data): 5555.55');

    consoleSpy.mockRestore();
  });

  it('should handle empty result sets gracefully', async () => {
    athenaMock.on(GetQueryResultsCommand).resolves({
      ResultSet: {
        Rows: [
          { Data: [{ VarCharValue: 'average_value' }] } // Only header
        ]
      }
    });

    const mockEvent = {
      detail: { queryExecutionId: 'empty-query-id', currentState: 'SUCCEEDED' }
    } as any;

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler(mockEvent);

    expect(consoleSpy).toHaveBeenCalledWith('No data returned from query.');

    consoleSpy.mockRestore();
  });
});
