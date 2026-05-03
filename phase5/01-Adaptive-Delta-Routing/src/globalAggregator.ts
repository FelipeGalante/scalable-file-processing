import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, BatchGetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { SQSEvent, SQSBatchResponse } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient(getAwsClientConfig()));

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const tableName = process.env.STATE_TABLE_NAME!;
  const globalPk = 'GLOBAL#AVERAGE';

  // 1. Extract all Message IDs
  const messageIds = event.Records.map(r => r.messageId);

  // 2. Pre-filter: Check which messages have ALREADY been processed
  const batchGetKeys = messageIds.map(id => ({ pk: `MSG#${id}`, sk: 'PROCESSED' }));

  const batchGetRes = await ddb.send(new BatchGetCommand({
    RequestItems: {
      [tableName]: { Keys: batchGetKeys }
    }
  }));

  const alreadyProcessedIds = new Set(
    batchGetRes.Responses?.[tableName]?.map(item => item.pk.replace('MSG#', '')) || []
  );

  let batchDeltaSum = 0n;
  let batchDeltaCount = 0n;
  const validRecords = [];

  // 3. Aggregate ONLY the messages that haven't been processed yet
  for (const record of event.Records) {
    if (alreadyProcessedIds.has(record.messageId)) {
      console.log(`Dropping duplicate message: ${record.messageId}`);
      continue;
    }

    const data = JSON.parse(record.body);
    batchDeltaSum += BigInt(data.deltaSum);
    batchDeltaCount += BigInt(data.deltaCount);
    validRecords.push(record);
  }

  if (validRecords.length === 0) return { batchItemFailures: [] };

  let success = false;
  let attempts = 0;

  // 4. Retry loop for Optimistic Concurrency Control (OCC)
  while (!success && attempts < 3) {
    attempts++;
    try {
      const stateRes = await ddb.send(new GetCommand({
        TableName: tableName,
        Key: { pk: globalPk, sk: 'STATE' },
      }));

      const state = stateRes.Item || {};
      const currentSum = BigInt(state.globalSum || '0');
      const currentCount = BigInt(state.globalCount || '0');
      const version = state.version || 0;

      const transactItems: any[] = [];

      // A. The Global State Update (with OCC Condition)
      transactItems.push({
        Put: {
          TableName: tableName,
          Item: {
            pk: globalPk,
            sk: 'STATE',
            globalSum: (currentSum + batchDeltaSum).toString(),
            globalCount: (currentCount + batchDeltaCount).toString(),
            version: version + 1,
          },
          ConditionExpression: "attribute_not_exists(#v) OR #v = :expectedVersion",
          ExpressionAttributeNames: { "#v": "version" },
          ExpressionAttributeValues: { ":expectedVersion": version }
        }
      });

      // B. Insert the Processed Message IDs
      const ttlTimestamp = Math.floor(Date.now() / 1000) + (14 * 24 * 60 * 60);
      for (const record of validRecords) {
        transactItems.push({
          Put: {
            TableName: tableName,
            Item: {
              pk: `MSG#${record.messageId}`,
              sk: 'PROCESSED',
              ttl: ttlTimestamp
            },
            ConditionExpression: "attribute_not_exists(pk)"
          }
        });
      }

      await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));

      success = true;
      const avg = (currentCount + batchDeltaCount) > 0n ? (currentSum + batchDeltaSum) / (currentCount + batchDeltaCount) : 0n;
      console.log(`Successfully committed ${validRecords.length} deltas. Global Avg: ${avg}`);

    } catch (error: any) {
      if (error.name === 'TransactionCanceledException') {
        console.warn(`Transaction canceled due to OCC conflict. Retrying...`);
        await new Promise(r => setTimeout(r, Math.random() * 200 * attempts));
      } else {
        throw error; 
      }
    }
  }

  if (!success) throw new Error('Failed to commit global state transaction due to high contention.');

  return { batchItemFailures: [] };
};
