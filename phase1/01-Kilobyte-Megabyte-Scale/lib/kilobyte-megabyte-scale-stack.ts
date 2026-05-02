import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as path from 'path';

export class KilobyteMegabyteScaleStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Provision the S3 Bucket
    const dataBucket = new s3.Bucket(this, 'DataProcessingBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    });

    // Provision the Node.js Lambda Function
    const processorFunction = new nodejs.NodejsFunction(this, 'FileProcessorLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/processor.ts'),
      handler: 'handler',
      memorySize: 128, // Keeping costs minimal since we use streams
      timeout: cdk.Duration.seconds(30), // KB/MB will easily process within 30s
      environment: {
        BUCKET_NAME: dataBucket.bucketName,
      },
    });

    // Grant Lambda read permissions to the S3 bucket
    dataBucket.grantRead(processorFunction);

    // Add S3 Event Notification to trigger Lambda on object creation
    dataBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(processorFunction),
      { suffix: '.txt' }
    );
  }
}