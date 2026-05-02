#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DecoupledDeltaAggregationStack } from '../lib/decoupled-delta-aggregation-stack';

const app = new cdk.App();
new DecoupledDeltaAggregationStack(app, 'DecoupledDeltaAggregationStack', {});