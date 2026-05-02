import { AthenaClient, GetQueryResultsCommand } from '@aws-sdk/client-athena';
import { EventBridgeEvent } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const athenaClient = new AthenaClient(getAwsClientConfig());

// Payload structure sent by EventBridge for Athena state changes
interface AthenaDetail {
  queryExecutionId: string;
  currentState: string;
}

export const handler = async (event: EventBridgeEvent<'Athena Query State Change', AthenaDetail>): Promise<void> => {
  const queryExecutionId = event.detail.queryExecutionId;

  console.log(`Fetching results for successful query: ${queryExecutionId}`);

  try {
    const command = new GetQueryResultsCommand({
      QueryExecutionId: queryExecutionId,
    });

    const response = await athenaClient.send(command);

    // Athena returns result sets in rows.
    // Row 0 is usually the column headers. Row 1 contains the actual data.
    const rows = response.ResultSet?.Rows;

    if (rows && rows.length > 1) {
      const averageValue = rows[1].Data?.[0]?.VarCharValue;
      console.log('--- MASSIVE DATA PROCESSING COMPLETE ---');
      console.log(`Calculated Average (across GB/TB/PB of data): ${averageValue}`);
    } else {
      console.log('No data returned from query.');
    }
  } catch (error) {
    console.error(`Error fetching results for query ${queryExecutionId}:`, error);
    throw error;
  }
};
