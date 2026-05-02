#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { GlueBigDataConverterStack } from '../lib/glue-big-data-converter-stack';

const app = new cdk.App();
new GlueBigDataConverterStack(app, 'GlueBigDataConverterStack', {});