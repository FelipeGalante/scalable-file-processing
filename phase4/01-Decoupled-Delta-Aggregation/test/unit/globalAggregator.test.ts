import { handler } from '../../src/globalAggregator';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  BatchGetCommand,
  GetCommand,
  TransactWriteCommand
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { SQSEvent } from 'aws-lambda';

// 1. Initialize the mock client
const ddbMock = mockClient(DynamoDBDocumentClient);

describe('Phase 4: Global Aggregator Idempotency & Transactions', () => {
  const tableName = 'MockStateTable';

  beforeEach(() => {
    // Reset mocks and environment variables before each test run
    ddbMock.reset();
    process.env.STATE_TABLE_NAME = tableName;
  });

  afterEach(() => {
    delete process.env.STATE_TABLE_NAME;
  });

  it('should filter duplicates and execute a transaction with valid deltas', async () => {
    // 2. Setup the SQS Event with 3 messages
    const mockSqsEvent: SQSEvent = {
      Records: [
        { messageId: 'msg-1', body: JSON.stringify({ deltaSum: '100', deltaCount: '2' }) },
        { messageId: 'msg-2', body: JSON.stringify({ deltaSum: '50', deltaCount: '1' }) }, // We will simulate this as a duplicate
        { messageId: 'msg-3', body: JSON.stringify({ deltaSum: '200', deltaCount: '4' }) },
      ]
    } as any;

    // 3. Mock BatchGetCommand: Simulate that 'msg-2' already exists in the database
    ddbMock.on(BatchGetCommand).resolves({
      Responses: {
        [tableName]: [
          { pk: 'MSG#msg-2', sk: 'PROCESSED' }
        ]
      }
    });

    // 4. Mock GetCommand: Simulate the current Global Average state
    ddbMock.on(GetCommand).resolves({
      Item: {
        pk: 'GLOBAL#AVERAGE',
        sk: 'STATE',
        globalSum: '1000',
        globalCount: '10',
        version: 5
      }
    });

    // 5. Mock TransactWriteCommand: Assume the transaction succeeds
    ddbMock.on(TransactWriteCommand).resolves({});

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    // 6. Execute the handler
    const response = await handler(mockSqsEvent);

    // 7. Verify SQS response (no failures)
    expect(response).toEqual({ batchItemFailures: [] });

    // 8. Verify the math and transaction arguments
    const transactCalls = ddbMock.commandCalls(TransactWriteCommand);
    expect(transactCalls).toHaveLength(1);

    const transactItems = transactCalls[0].args[0].input.TransactItems!;
    
    // Should contain 3 items: 1 Global Update + 2 tracking inserts (msg-1, msg-3)
    expect(transactItems).toHaveLength(3);

    // Verify the Global State Update (msg-1 + msg-3 -> Sum + 300, Count + 6)
    const globalUpdate = transactItems[0].Put?.Item;
    expect(globalUpdate?.globalSum).toBe('1300'); // 1000 + 100 + 200
    expect(globalUpdate?.globalCount).toBe('16'); // 10 + 2 + 4
    expect(globalUpdate?.version).toBe(6);

    // Verify tracking items exist
    const insertedIds = transactItems.slice(1).map(t => t.Put?.Item?.pk);
    expect(insertedIds).toContain('MSG#msg-1');
    expect(insertedIds).toContain('MSG#msg-3');
    expect(insertedIds).not.toContain('MSG#msg-2'); // Should have been dropped

    expect(consoleSpy).toHaveBeenCalledWith('Dropping duplicate message: msg-2');

    consoleSpy.mockRestore();
  });
});
