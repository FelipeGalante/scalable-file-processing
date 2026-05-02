import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as path from 'path';

export class EventBridgeSqsFifoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const dataBucket = new s3.Bucket(this, 'DynamicDataBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      eventBridgeEnabled: true,
    });

    const stateTable = new dynamodb.Table(this, 'ProcessingStateTable', {
      partitionKey: { name: 'fileKey', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const fifoQueue = new sqs.Queue(this, 'FileUpdateQueue.fifo', {
      fifo: true,
      contentBasedDeduplication: true,
      visibilityTimeout: cdk.Duration.minutes(6),
    });

    // 1. The Dispatcher Lambda (Extremely lightweight)
    const dispatcherLambda = new nodejs.NodejsFunction(this, 'DispatcherLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/dispatcher.ts'),
      handler: 'handler',
      memorySize: 128,
      timeout: cdk.Duration.seconds(10), // Should execute in under 1 second
      environment: {
        FIFO_QUEUE_URL: fifoQueue.queueUrl,
      },
    });

    fifoQueue.grantSendMessages(dispatcherLambda);

    // 2. EventBridge Rule routes to the Dispatcher Lambda, NOT SQS directly
    new events.Rule(this, 'S3ToDispatcherRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [dataBucket.bucketName] },
        },
      },
      targets: [new targets.LambdaFunction(dispatcherLambda)],
    });

    // 3. The Processing Lambda (Heavy lifting)
    const processorLambda = new nodejs.NodejsFunction(this, 'ProcessorLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/processor.ts'),
      handler: 'handler',
      memorySize: 256,
      timeout: cdk.Duration.minutes(5),
      environment: {
        STATE_TABLE_NAME: stateTable.tableName,
      },
    });

    dataBucket.grantRead(processorLambda);
    stateTable.grantReadWriteData(processorLambda);

    processorLambda.addEventSource(new SqsEventSource(fifoQueue, {
      batchSize: 1,
    }));
  }
}