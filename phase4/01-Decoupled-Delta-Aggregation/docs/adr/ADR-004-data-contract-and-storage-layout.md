# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Processors emit compact `{deltaSum, deltaCount}` messages to aggregation queue.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
