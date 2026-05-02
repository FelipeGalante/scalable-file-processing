import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as path from 'path';

export class OccAndRetriesStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const dataBucket = new s3.Bucket(this, 'DynamicDataBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const stateTable = new dynamodb.Table(this, 'ProcessingStateTable', {
      partitionKey: { name: 'fileKey', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const deltaProcessorLambda = new nodejs.NodejsFunction(this, 'DeltaProcessorLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/deltaProcessor.ts'),
      handler: 'handler',
      memorySize: 256,
      timeout: cdk.Duration.minutes(5),
      environment: {
        STATE_TABLE_NAME: stateTable.tableName,
      },
    });

    dataBucket.grantRead(deltaProcessorLambda);
    stateTable.grantReadWriteData(deltaProcessorLambda);

    dataBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(deltaProcessorLambda),
      { suffix: '.txt' }
    );
  }
}