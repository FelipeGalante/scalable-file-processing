# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
This adds write contention overhead but avoids immediate infrastructure complexity while concurrency remains moderate.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
