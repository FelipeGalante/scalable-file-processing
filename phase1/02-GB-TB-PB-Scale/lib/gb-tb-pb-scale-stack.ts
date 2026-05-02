import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as glue from 'aws-cdk-lib/aws-glue';
import * as path from 'path';

export class GbTbPbScaleStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 Buckets for Data and Athena Query Results
    const dataBucket = new s3.Bucket(this, 'LargeDataBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const athenaResultsBucket = new s3.Bucket(this, 'AthenaResultsBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 2. AWS Glue Database & Table definition (Treats the text file as a 1-column table)
    const database = new glue.CfnDatabase(this, 'NumbersDatabase', {
      catalogId: this.account,
      databaseInput: { name: 'large_numbers_db' },
    });

    const table = new glue.CfnTable(this, 'NumbersTable', {
      catalogId: this.account,
      databaseName: database.ref,
      tableInput: {
        name: 'numbers_table',
        tableType: 'EXTERNAL_TABLE',
        parameters: { 'classification': 'csv' },
        storageDescriptor: {
          location: `s3://${dataBucket.bucketName}/`,
          inputFormat: 'org.apache.hadoop.mapred.TextInputFormat',
          outputFormat: 'org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat',
          serdeInfo: {
            serializationLibrary: 'org.apache.hadoop.hive.serde2.lazy.LazySimpleSerDe',
            parameters: { 'field.delim': ',' }, // Since it's one number per line, delimiter hardly matters
          },
          columns: [{ name: 'val', type: 'bigint' }],
        },
      },
    });

    // 3. Trigger Lambda: Starts Athena Query
    const triggerLambda = new nodejs.NodejsFunction(this, 'TriggerAthenaLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/triggerQuery.ts'),
      handler: 'handler',
      environment: {
        DATABASE_NAME: database.ref,
        TABLE_NAME: 'numbers_table',
        RESULTS_BUCKET: `s3://${athenaResultsBucket.bucketName}/results/`,
      },
    });

    dataBucket.grantRead(triggerLambda);
    athenaResultsBucket.grantReadWrite(triggerLambda);
    triggerLambda.addToRolePolicy(new iam.PolicyStatement({
      actions: ['athena:StartQueryExecution'],
      resources: ['*'], // In production, restrict to specific Athena workgroup
    }));

    // Trigger on file upload
    dataBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(triggerLambda),
      { suffix: '.txt' }
    );

    // 4. Result Lambda: Processes the successful Athena query
    const resultLambda = new nodejs.NodejsFunction(this, 'ProcessResultLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/processResult.ts'),
      handler: 'handler',
    });

    athenaResultsBucket.grantRead(resultLambda);
    resultLambda.addToRolePolicy(new iam.PolicyStatement({
      actions: ['athena:GetQueryExecution', 'athena:GetQueryResults'],
      resources: ['*'],
    }));

    // 5. EventBridge Rule: Trigger Result Lambda when Athena finishes
    new events.Rule(this, 'AthenaQuerySuccessRule', {
      eventPattern: {
        source: ['aws.athena'],
        detailType: ['Athena Query State Change'],
        detail: {
          currentState: ['SUCCEEDED'],
        },
      },
      targets: [new targets.LambdaFunction(resultLambda)],
    });
  }
}