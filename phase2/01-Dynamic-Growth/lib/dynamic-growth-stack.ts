import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as path from 'path';

export class DynamicGrowthStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 Bucket for the dynamically growing file
    const dataBucket = new s3.Bucket(this, 'DynamicDataBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 2. DynamoDB Table for State Management
    const stateTable = new dynamodb.Table(this, 'ProcessingStateTable', {
      partitionKey: { name: 'fileKey', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 3. Node.js Lambda for Delta Processing
    const deltaProcessorLambda = new nodejs.NodejsFunction(this, 'DeltaProcessorLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/deltaProcessor.ts'),
      handler: 'handler',
      memorySize: 256, // Slightly more memory for handling stream buffers
      timeout: cdk.Duration.minutes(5),
      environment: {
        STATE_TABLE_NAME: stateTable.tableName,
      },
    });

    // Grant Permissions
    dataBucket.grantRead(deltaProcessorLambda);
    stateTable.grantReadWriteData(deltaProcessorLambda);

    // Trigger Lambda on S3 Object modifications
    dataBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(deltaProcessorLambda),
      { suffix: '.txt' }
    );
  }
}