# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

## Decision
Micro-batching reduces orchestration churn and throttling retries at peak upload rates.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
