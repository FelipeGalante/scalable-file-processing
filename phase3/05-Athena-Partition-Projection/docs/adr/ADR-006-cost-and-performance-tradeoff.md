# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

## Decision
Removes crawler cost and reduces metadata round trips for high-concurrency query workloads.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
