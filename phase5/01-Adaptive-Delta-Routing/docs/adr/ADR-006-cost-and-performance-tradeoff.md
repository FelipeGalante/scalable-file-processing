# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Adaptive laneing minimizes over-provisioning by matching workload size to compute strategy.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
