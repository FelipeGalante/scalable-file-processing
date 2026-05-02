import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as path from 'path';

export class DlqAndRedriveStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const dataBucket = new s3.Bucket(this, 'DynamicDataBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      eventBridgeEnabled: true,
    });

    // 1. Create the DLQ First
    const fileUpdateDlq = new sqs.Queue(this, 'FileUpdateDLQ.fifo', {
      fifo: true,
      retentionPeriod: cdk.Duration.days(14), 
    });

    // 2. Create the Main FIFO Queue with the DLQ configured
    const fifoQueue = new sqs.Queue(this, 'FileUpdateQueue.fifo', {
      fifo: true,
      contentBasedDeduplication: true,
      visibilityTimeout: cdk.Duration.minutes(6), 
      deadLetterQueue: {
        queue: fileUpdateDlq,
        maxReceiveCount: 3, 
      },
    });

    // Explicitly allow the DLQ to redrive messages ONLY back to the Main Queue
    const cfnDlq = fileUpdateDlq.node.defaultChild as sqs.CfnQueue;
    cfnDlq.redriveAllowPolicy = {
      redrivePermission: 'byQueue',
      sourceQueueArns: [fifoQueue.queueArn],
    };

    // 3. The Dispatcher Lambda 
    const dispatcherLambda = new nodejs.NodejsFunction(this, 'DispatcherLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/dispatcher.ts'),
      handler: 'handler',
      memorySize: 128,
      timeout: cdk.Duration.seconds(10), 
      environment: {
        FIFO_QUEUE_URL: fifoQueue.queueUrl,
      },
    });

    fifoQueue.grantSendMessages(dispatcherLambda);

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

    // 4. The Processing Lambda
    const processorLambda = new nodejs.NodejsFunction(this, 'ProcessorLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/processor.ts'),
      handler: 'handler',
      memorySize: 256,
      timeout: cdk.Duration.minutes(5),
    });

    processorLambda.addEventSource(new SqsEventSource(fifoQueue, {
      batchSize: 1,
    }));

    // 5. CloudWatch Alarm for the DLQ
    new cloudwatch.Alarm(this, 'DlqMessageAlarm', {
      metric: fileUpdateDlq.metricApproximateNumberOfMessagesVisible(),
      evaluationPeriods: 1,
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      alarmDescription: 'Alarm when messages are moved to the File Update DLQ',
    });

    // Output the ARNs so we can easily copy them for our script
    new cdk.CfnOutput(this, 'DlqArn', { value: fileUpdateDlq.queueArn });
    new cdk.CfnOutput(this, 'MainQueueArn', { value: fifoQueue.queueArn });
  }
}