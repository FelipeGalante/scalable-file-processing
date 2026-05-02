#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DlqAndRedriveStack } from '../lib/dlq-and-redrive-stack';

const app = new cdk.App();
new DlqAndRedriveStack(app, 'DlqAndRedriveStack', {});