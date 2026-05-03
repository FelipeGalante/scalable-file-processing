import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as path from 'path';

export class AdaptiveRoutingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 & DynamoDB State
    const dataBucket = new s3.Bucket(this, 'AdaptiveDataBucket', {
      eventBridgeEnabled: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const mapResultsBucket = new s3.Bucket(this, 'MapResultsBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const stateTable = new dynamodb.Table(this, 'AdaptiveSystemState', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 2. Queues
    const fastLaneQueue = new sqs.Queue(this, 'FastLaneQueue.fifo', {
      fifo: true,
      contentBasedDeduplication: true,
      visibilityTimeout: cdk.Duration.minutes(5),
    });

    const globalDeltaQueue = new sqs.Queue(this, 'GlobalDeltaQueue', {
      visibilityTimeout: cdk.Duration.minutes(5),
    });

    // 3. Lambdas
    const fastProcessorLambda = new nodejs.NodejsFunction(this, 'FastProcessor', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/fastProcessor.ts'),
      timeout: cdk.Duration.minutes(5),
      environment: {
        GLOBAL_DELTA_QUEUE_URL: globalDeltaQueue.queueUrl,
      },
    });
    dataBucket.grantRead(fastProcessorLambda);
    globalDeltaQueue.grantSendMessages(fastProcessorLambda);
    fastProcessorLambda.addEventSource(new SqsEventSource(fastLaneQueue, { batchSize: 1 }));

    const heavyMapperLambda = new nodejs.NodejsFunction(this, 'HeavyMapper', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/heavyMapper.ts'),
      timeout: cdk.Duration.minutes(15),
      memorySize: 1024,
    });
    dataBucket.grantRead(heavyMapperLambda);

    const heavyReducerLambda = new nodejs.NodejsFunction(this, 'HeavyReducer', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/heavyReducer.ts'),
      timeout: cdk.Duration.minutes(5),
      memorySize: 512,
      environment: {
        GLOBAL_DELTA_QUEUE_URL: globalDeltaQueue.queueUrl,
      },
    });
    mapResultsBucket.grantRead(heavyReducerLambda);
    globalDeltaQueue.grantSendMessages(heavyReducerLambda);

    const globalAggregatorLambda = new nodejs.NodejsFunction(this, 'GlobalAggregator', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/globalAggregator.ts'),
      timeout: cdk.Duration.minutes(5),
      environment: { STATE_TABLE_NAME: stateTable.tableName },
    });
    stateTable.grantReadWriteData(globalAggregatorLambda);
    globalAggregatorLambda.addEventSource(new SqsEventSource(globalDeltaQueue, {
      batchSize: 50,
      maxBatchingWindow: cdk.Duration.seconds(5)
    }));

    // 4. Step Functions Heavy Lane Orchestration
    const distributedMap = new sfn.CustomState(this, 'Heavy Lane Distributed Map', {
      stateJson: {
        Type: 'Map',
        MaxConcurrency: 10000,
        ItemReader: {
          Resource: 'arn:aws:states:::states:jsonPaths',
          ReaderConfig: { InputType: 'JSON' },
          Params: { 'Payload.$': '$.chunks' }
        },
        ItemProcessor: {
          ProcessorConfig: { Mode: 'DISTRIBUTED', ExecutionType: 'STANDARD' },
          StartAt: 'RunHeavyMapper',
          States: {
            RunHeavyMapper: {
              Type: 'Task',
              Resource: 'arn:aws:states:::lambda:invoke',
              OutputPath: '$.Payload',
              Parameters: {
                FunctionName: heavyMapperLambda.functionArn,
                'Payload.$': '$'
              },
              End: true
            }
          }
        },
        ResultWriter: {
          Resource: 'arn:aws:states:::s3:putObject',
          Params: {
            Bucket: mapResultsBucket.bucketName,
            Prefix: 'map-results/'
          }
        },
        ResultPath: '$.mapOutput'
      }
    });

    const reduceTask = new tasks.LambdaInvoke(this, 'Heavy Lane Reducer', {
      lambdaFunction: heavyReducerLambda,
      payload: sfn.TaskInput.fromObject({
        fileKey: sfn.JsonPath.stringAt('$.fileKey'),
        ResultWriterDetails: sfn.JsonPath.objectAt('$.mapOutput.ResultWriterDetails')
      }),
      resultPath: sfn.JsonPath.DISCARD,
    });

    const definition = sfn.Chain.start(distributedMap as any).next(reduceTask);

    const heavyLaneStateMachine = new sfn.StateMachine(this, 'HeavyLaneStateMachine', {
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: cdk.Duration.hours(2),
    });

    // 5. The Smart Router
    const routerLambda = new nodejs.NodejsFunction(this, 'SmartRouter', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/router.ts'),
      timeout: cdk.Duration.seconds(30),
      environment: {
        STATE_TABLE_NAME: stateTable.tableName,
        FAST_LANE_QUEUE_URL: fastLaneQueue.queueUrl,
        HEAVY_LANE_SFN_ARN: heavyLaneStateMachine.stateMachineArn,
      },
    });
    dataBucket.grantRead(routerLambda);
    stateTable.grantReadWriteData(routerLambda);
    fastLaneQueue.grantSendMessages(routerLambda);
    heavyLaneStateMachine.grantStartExecution(routerLambda);

    new events.Rule(this, 'S3UploadRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [dataBucket.bucketName] },
        },
      },
      targets: [new targets.LambdaFunction(routerLambda)],
    });
  }
}