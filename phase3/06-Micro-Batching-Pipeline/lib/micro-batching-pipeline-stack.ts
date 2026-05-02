import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as pipes from 'aws-cdk-lib/aws-pipes';
import * as iam from 'aws-cdk-lib/aws-iam';

export class MicroBatchingPipelineStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 Bucket
    const rawDataBucket = new s3.Bucket(this, 'RawDataBucket', {
      eventBridgeEnabled: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 2. SQS Buffer Queue
    const batchingQueue = new sqs.Queue(this, 'EventBatchingQueue', {
      visibilityTimeout: cdk.Duration.minutes(5),
    });

    // 3. Route S3 Events to the SQS Queue (Not directly to Step Functions)
    new events.Rule(this, 'S3ToSqsRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [rawDataBucket.bucketName] },
          object: { key: [{ suffix: '.txt' }] },
        },
      },
      targets: [new targets.SqsQueue(batchingQueue)],
    });

    // 4. The target Step Function (explicit multi-stage data pipeline contract)
    const startGlueWorkflow = new sfn.Pass(this, 'Start Glue Workflow', {
      result: sfn.Result.fromObject({
        stage: 'glue-etl-started',
        note: 'Batch enters distributed ETL stage',
      }),
      resultPath: '$.pipeline.glue',
    });

    const runAthenaAggregation = new sfn.Pass(this, 'Run Athena Aggregation', {
      result: sfn.Result.fromObject({
        stage: 'athena-aggregation-started',
        note: 'Batch proceeds to serverless SQL aggregation stage',
      }),
      resultPath: '$.pipeline.athena',
    });

    const publishPipelineOutcome = new sfn.Pass(this, 'Publish Pipeline Outcome', {
      result: sfn.Result.fromObject({
        status: 'pipeline-submitted',
      }),
      resultPath: '$.pipeline.outcome',
    });

    const pipelineStateMachine = new sfn.StateMachine(this, 'BatchPipelineStateMachine', {
      definitionBody: sfn.DefinitionBody.fromChainable(
        sfn.Chain.start(startGlueWorkflow)
          .next(runAthenaAggregation)
          .next(publishPipelineOutcome)
      ),
      stateMachineType: sfn.StateMachineType.STANDARD,
    });

    // 5. IAM Role for EventBridge Pipes
    const pipeRole = new iam.Role(this, 'PipeRole', {
      assumedBy: new iam.ServicePrincipal('pipes.amazonaws.com'),
    });
    batchingQueue.grantConsumeMessages(pipeRole);
    pipelineStateMachine.grantStartExecution(pipeRole);

    // 6. Create the EventBridge Pipe for Micro-Batching
    new pipes.CfnPipe(this, 'SqsToStepFunctionsPipe', {
      roleArn: pipeRole.roleArn,
      source: batchingQueue.queueArn,
      target: pipelineStateMachine.stateMachineArn,
      sourceParameters: {
        sqsQueueParameters: {
          batchSize: 100, // Pull up to 100 messages at once
          maximumBatchingWindowInSeconds: 60, // Or wait up to 60 seconds, whichever comes first
        },
      },
      targetParameters: {
        stepFunctionStateMachineParameters: {
          invocationType: 'FIRE_AND_FORGET', // Asynchronous invocation
        },
      },
    });
  }
}
