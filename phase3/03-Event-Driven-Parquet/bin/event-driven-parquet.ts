#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ParquetConverterStack } from '../lib/event-driven-parquet-stack';

const app = new cdk.App();
new ParquetConverterStack(app, 'ParquetConverterStack', {});