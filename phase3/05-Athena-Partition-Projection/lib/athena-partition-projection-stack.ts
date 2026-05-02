import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as glue from 'aws-cdk-lib/aws-glue';

export class AthenaPartitionProjectionStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const dataBucket = new s3.Bucket(this, 'PetabyteDataBucket', {
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const database = new glue.CfnDatabase(this, 'AnalyticsDatabase', {
      catalogId: this.account,
      databaseInput: { name: 'analytics_db' },
    });

    const table = new glue.CfnTable(this, 'DistributedNumbersTable', {
      catalogId: this.account,
      databaseName: database.ref,
      tableInput: {
        name: 'petabyte_numbers',
        tableType: 'EXTERNAL_TABLE',

        // 1. Define the partition columns
        partitionKeys: [
          { name: 'year', type: 'string' },
          { name: 'month', type: 'string' },
          { name: 'day', type: 'string' }
        ],

        parameters: {
          'classification': 'parquet',
          'has_encrypted_data': 'false',

          // ==========================================
          // 🚀 ATHENA PARTITION PROJECTION CONFIG
          // ==========================================

          // Enable the feature
          'projection.enabled': 'true',

          // Configure 'year' as an integer range
          'projection.year.type': 'integer',
          // Keep the upper bound far enough to avoid periodic table maintenance.
          'projection.year.range': '2024,2100',

          // Configure 'month' as an integer range
          'projection.month.type': 'integer',
          'projection.month.range': '1,12',

          // Configure 'day' as an integer range
          'projection.day.type': 'integer',
          'projection.day.range': '1,31',

          // The S3 URI Template Athena will use to find the data.
          // It dynamically replaces the variables with the requested partitions.
          'storage.location.template': `s3://${dataBucket.bucketName}/data/year=\${year}/month=\${month}/day=\${day}/`,
        },

        storageDescriptor: {
          location: `s3://${dataBucket.bucketName}/data/`,
          inputFormat: 'org.apache.hadoop.hive.ql.io.parquet.MapredParquetInputFormat',
          outputFormat: 'org.apache.hadoop.hive.ql.io.parquet.MapredParquetOutputFormat',
          serdeInfo: {
            serializationLibrary: 'org.apache.hadoop.hive.ql.io.parquet.serde.ParquetHiveSerDe',
          },
          columns: [
            { name: 'value', type: 'bigint' }
          ],
        },
      },
    });
  }
}
