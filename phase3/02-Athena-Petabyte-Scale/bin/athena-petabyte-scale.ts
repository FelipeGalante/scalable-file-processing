#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { AthenaPetabyteScaleStack } from '../lib/athena-petabyte-scale-stack';

const app = new cdk.App();
new AthenaPetabyteScaleStack(app, 'AthenaPetabyteScaleStack', {});