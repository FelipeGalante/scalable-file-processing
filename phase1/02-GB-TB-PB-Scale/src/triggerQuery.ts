import { AthenaClient, StartQueryExecutionCommand } from '@aws-sdk/client-athena';
import { S3Event } from 'aws-lambda';
import { getAwsClientConfig } from './awsClientConfig';

const athenaClient = new AthenaClient(getAwsClientConfig());

export const handler = async (event: S3Event): Promise<void> => {
  const database = process.env.DATABASE_NAME!;
  const table = process.env.TABLE_NAME!;
  const resultsBucket = process.env.RESULTS_BUCKET!;

  // Note: Athena maps to the S3 bucket/prefix via Glue, so any file dumped
  // into the bucket is immediately queryable.
  const query = `SELECT AVG(val) as average_value FROM ${database}.${table}`;

  try {
    const command = new StartQueryExecutionCommand({
      QueryString: query,
      QueryExecutionContext: {
        Database: database,
      },
      ResultConfiguration: {
        OutputLocation: resultsBucket,
      },
    });

    const response = await athenaClient.send(command);
    console.log(`Started Athena query execution. Execution ID: ${response.QueryExecutionId}`);
  } catch (error) {
    console.error('Error starting Athena query:', error);
    throw error;
  }
};
