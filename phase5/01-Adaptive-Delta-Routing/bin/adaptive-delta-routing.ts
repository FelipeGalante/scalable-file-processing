#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { AdaptiveRoutingStack } from '../lib/adaptive-delta-routing-stack';

const app = new cdk.App();
new AdaptiveRoutingStack(app, 'AdaptiveRoutingStack', {});