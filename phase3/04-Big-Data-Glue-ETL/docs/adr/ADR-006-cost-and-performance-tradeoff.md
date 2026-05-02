# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
Higher per-run startup overhead is justified for large payload efficiency and reliability.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
