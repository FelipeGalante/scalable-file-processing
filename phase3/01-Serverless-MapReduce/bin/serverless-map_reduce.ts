#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ServerlessMapReduceStack } from '../lib/serverless-map_reduce-stack';

const app = new cdk.App();
new ServerlessMapReduceStack(app, 'ServerlessMapReduceStack', {});