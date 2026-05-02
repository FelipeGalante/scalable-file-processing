#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { GbTbPbScaleStack } from '../lib/gb-tb-pb-scale-stack';

const app = new cdk.App();
new GbTbPbScaleStack(app, 'GbTbPbScaleStack', {});