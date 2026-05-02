#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { OccAndRetriesStack } from '../lib/occ-and-retries-stack';

const app = new cdk.App();
new OccAndRetriesStack(app, 'OccAndRetriesStack', {});