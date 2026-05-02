import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as path from 'path';

export class DecoupledDeltaAggregationStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 & DynamoDB
    const dataBucket = new s3.Bucket(this, 'DynamicNFilesBucket', { eventBridgeEnabled: true, removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true });

    const stateTable = new dynamodb.Table(this, 'SystemStateTable', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 2. Queues
    const fileUpdateFifo = new sqs.Queue(this, 'FileUpdateQueue.fifo', { fifo: true, contentBasedDeduplication: true, visibilityTimeout: cdk.Duration.minutes(5) });
    const globalDeltaQueue = new sqs.Queue(this, 'GlobalDeltaQueue', { visibilityTimeout: cdk.Duration.minutes(5) }); // Standard queue for high throughput

    // 3. Dispatcher Lambda (Routes S3 events to FIFO)
    const dispatcherLambda = new nodejs.NodejsFunction(this, 'Dispatcher', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/dispatcher.ts'),
      environment: { FIFO_QUEUE_URL: fileUpdateFifo.queueUrl },
    });
    fileUpdateFifo.grantSendMessages(dispatcherLambda);

    new events.Rule(this, 'S3UploadRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [dataBucket.bucketName] },
        },
      },
      targets: [new targets.LambdaFunction(dispatcherLambda)],
    });

    // 4. File Processor Lambda (Calculates Delta & Updates File State)
    const fileProcessorLambda = new nodejs.NodejsFunction(this, 'FileProcessor', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/fileProcessor.ts'),
      timeout: cdk.Duration.minutes(5),
      environment: {
        STATE_TABLE_NAME: stateTable.tableName,
        GLOBAL_DELTA_QUEUE_URL: globalDeltaQueue.queueUrl,
      },
    });
    dataBucket.grantRead(fileProcessorLambda);
    stateTable.grantReadWriteData(fileProcessorLambda);
    globalDeltaQueue.grantSendMessages(fileProcessorLambda);
    fileProcessorLambda.addEventSource(new SqsEventSource(fileUpdateFifo, { batchSize: 1 }));

    // 5. Global Aggregator Lambda (Micro-batches global state updates)
    const globalAggregatorLambda = new nodejs.NodejsFunction(this, 'GlobalAggregator', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/globalAggregator.ts'),
      timeout: cdk.Duration.minutes(5),
      environment: { STATE_TABLE_NAME: stateTable.tableName },
    });
    stateTable.grantReadWriteData(globalAggregatorLambda);

    // Process up to 100 deltas at a time to reduce DB contention
    globalAggregatorLambda.addEventSource(new SqsEventSource(globalDeltaQueue, {
      batchSize: 50, // Reduced to 50 because DynamoDB TransactWriteItems limit is 100 items (1 global update + 50 msg trackers = 51)
      maxBatchingWindow: cdk.Duration.seconds(5)
    }));
  }
}