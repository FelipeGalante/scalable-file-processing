#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { EventBridgeSqsFifoStack } from '../lib/event_bridge-sqs-fifo-stack';

const app = new cdk.App();
new EventBridgeSqsFifoStack(app, 'EventBridgeSqsFifoStack', {});