import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as glue from 'aws-cdk-lib/aws-glue';

export class AthenaPetabyteScaleStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. The S3 Bucket holding 1 to N Parquet files
    const dataBucket = new s3.Bucket(this, 'PetabyteDataBucket', {
      removalPolicy: cdk.RemovalPolicy.RETAIN, // Never auto-delete a PB of data!
    });

    // 2. Define the Glue Database
    const database = new glue.CfnDatabase(this, 'AnalyticsDatabase', {
      catalogId: this.account,
      databaseInput: { name: 'analytics_db' },
    });

    // 3. Define the Glue Table treating all N files as one dataset
    const table = new glue.CfnTable(this, 'DistributedNumbersTable', {
      catalogId: this.account,
      databaseName: database.ref,
      tableInput: {
        name: 'petabyte_numbers',
        tableType: 'EXTERNAL_TABLE',
        parameters: {
          'classification': 'parquet',
          'has_encrypted_data': 'false',
        },
        // We define the partition keys here (e.g., querying data by year/month)
        partitionKeys: [
          { name: 'year', type: 'string' },
          { name: 'month', type: 'string' }
        ],
        storageDescriptor: {
          // This tells Athena: "Treat every file in this S3 path as part of this table"
          location: `s3://${dataBucket.bucketName}/data/`,

          // Using Parquet input/output formats for extreme compression and speed
          inputFormat: 'org.apache.hadoop.hive.ql.io.parquet.MapredParquetInputFormat',
          outputFormat: 'org.apache.hadoop.hive.ql.io.parquet.MapredParquetOutputFormat',
          serdeInfo: {
            serializationLibrary: 'org.apache.hadoop.hive.ql.io.parquet.serde.ParquetHiveSerDe',
          },
          // Our actual schema
          columns: [
            { name: 'value', type: 'bigint' } // Stored as 64-bit integer
          ],
        },
      },
    });
  }
}