#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { MicroBatchingPipelineStack } from '../lib/micro-batching-pipeline-stack';

const app = new cdk.App();
new MicroBatchingPipelineStack(app, 'MicroBatchingPipelineStack', {});