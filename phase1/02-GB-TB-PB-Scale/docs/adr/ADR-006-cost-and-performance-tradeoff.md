# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Serverless SQL trades orchestration complexity for bytes-scanned billing and near-zero idle orchestration cost.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
