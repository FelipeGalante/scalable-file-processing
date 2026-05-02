#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DynamicGrowthStack } from '../lib/dynamic-growth-stack';

const app = new cdk.App();
new DynamicGrowthStack(app, 'DynamicGrowthStack', {});