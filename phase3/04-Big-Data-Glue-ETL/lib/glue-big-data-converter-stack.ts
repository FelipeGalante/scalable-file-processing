import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as glue from 'aws-cdk-lib/aws-glue';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as path from 'path';

export class GlueBigDataConverterStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. S3 Buckets
    const scriptBucket = new s3.Bucket(this, 'GlueScriptsBucket', { removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true });
    const rawBucket = new s3.Bucket(this, 'RawDataBucket', { eventBridgeEnabled: true, removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true });
    const processedBucket = new s3.Bucket(this, 'ProcessedParquetBucket', { removalPolicy: cdk.RemovalPolicy.DESTROY, autoDeleteObjects: true });

    // 2. Deploy the PySpark script to S3 so Glue can access it
    new s3deploy.BucketDeployment(this, 'DeployGlueScript', {
      sources: [s3deploy.Source.asset(path.join(__dirname, '../src/glue'))],
      destinationBucket: scriptBucket,
    });

    // 3. IAM Role for AWS Glue
    const glueRole = new iam.Role(this, 'GlueJobRole', {
      assumedBy: new iam.ServicePrincipal('glue.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSGlueServiceRole'),
      ],
    });

    scriptBucket.grantRead(glueRole);
    rawBucket.grantRead(glueRole);
    processedBucket.grantWrite(glueRole);

    // 4. Provision the AWS Glue Job
    const parquetConverterJob = new glue.CfnJob(this, 'TextToParquetJob', {
      name: 'massive_text_to_parquet_job',
      role: glueRole.roleArn,
      command: {
        name: 'glueetl', // Tells AWS this is an Apache Spark ETL job
        scriptLocation: `s3://${scriptBucket.bucketName}/text_to_parquet.py`,
        pythonVersion: '3',
      },
      // Glue 4.0 provides modern Spark 3.3 environments
      glueVersion: '4.0',
      // DPU (Data Processing Units) dictate the size of your cluster.
      // 10 DPUs is a great starting point for hundreds of GBs.
      numberOfWorkers: 10,
      workerType: 'G.1X', // Standard compute optimized worker
      executionProperty: { maxConcurrentRuns: 5 },
    });

    // 5. Launcher Lambda to trigger Glue from S3 events
    const launcherLambda = new nodejs.NodejsFunction(this, 'GlueLauncherLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../src/glueLauncher.ts'),
      handler: 'handler',
      environment: {
        GLUE_JOB_NAME: parquetConverterJob.name!,
        DEST_BUCKET_NAME: processedBucket.bucketName,
      },
    });

    launcherLambda.addToRolePolicy(new iam.PolicyStatement({
      actions: ['glue:StartJobRun'],
      resources: [cdk.Stack.of(this).formatArn({
        service: 'glue',
        resource: 'job',
        resourceName: parquetConverterJob.name!,
      })],
    }));

    // 6. Route S3 Object Created events to the Launcher
    new events.Rule(this, 'TriggerGlueOnUpload', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [rawBucket.bucketName] },
        },
      },
      targets: [new targets.LambdaFunction(launcherLambda)],
    });
  }
}
