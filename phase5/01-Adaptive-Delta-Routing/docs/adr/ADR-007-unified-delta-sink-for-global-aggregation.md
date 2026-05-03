# ADR-007: Unified Delta Sink for Global Aggregation

## Status
Accepted

## Context
Multiple compute paths updating global state directly create inconsistent contention behavior and duplicate-control complexity.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Normalize lane outputs into `{deltaSum, deltaCount}` messages published to a shared global aggregation queue.

## Consequences
Global state logic is centralized and easier to harden, but queue throughput and backlog must be monitored closely.
