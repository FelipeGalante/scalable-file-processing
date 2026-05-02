import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as path from 'path';

export class ParquetConverterStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Raw Bucket (Landing Zone)
    const rawBucket = new s3.Bucket(this, 'RawTextBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 2. Processed Bucket (Athena Query Zone)
    const processedBucket = new s3.Bucket(this, 'ProcessedParquetBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // 3. Converter Lambda
    const converterLambda = new nodejs.NodejsFunction(this, 'TextToParquetLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/converter.ts'),
      handler: 'handler',
      // AWS Lambda now supports up to 10GB of /tmp storage.
      // We enable 1GB here to provide enough room to write the Parquet file.
      ephemeralStorageSize: cdk.Size.mebibytes(1024),
      memorySize: 1024,
      timeout: cdk.Duration.minutes(5),
      environment: {
        PROCESSED_BUCKET_NAME: processedBucket.bucketName,
      },
      bundling: {
        // Ensure the parquet library is bundled correctly
        nodeModules: ['@dsnp/parquetjs'],
      },
    });

    // 4. Permissions
    rawBucket.grantRead(converterLambda);
    processedBucket.grantWrite(converterLambda);

    // 5. Trigger Lambda on raw .txt uploads
    rawBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(converterLambda),
      { suffix: '.txt' }
    );
  }
}