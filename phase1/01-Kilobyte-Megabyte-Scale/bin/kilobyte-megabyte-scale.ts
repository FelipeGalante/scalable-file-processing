#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { KilobyteMegabyteScaleStack } from '../lib/kilobyte-megabyte-scale-stack';

const app = new cdk.App();
new KilobyteMegabyteScaleStack(app, 'KilobyteMegabyteScaleStack', {});