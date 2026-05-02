#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { AthenaPartitionProjectionStack } from '../lib/athena-partition-projection-stack';

const app = new cdk.App();
new AthenaPartitionProjectionStack(app, 'AthenaPartitionProjectionStack', {});