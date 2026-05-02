# ADR-007: Unified Delta Sink for Global Aggregation

## Status
Accepted

## Context
Multiple compute paths updating global state directly create inconsistent contention behavior and duplicate-control complexity.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Normalize lane outputs into `{deltaSum, deltaCount}` messages published to a shared global aggregation queue.

## Consequences
Global state logic is centralized and easier to harden, but queue throughput and backlog must be monitored closely.
