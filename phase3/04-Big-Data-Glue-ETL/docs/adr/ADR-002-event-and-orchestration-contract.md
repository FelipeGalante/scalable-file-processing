# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
EventBridge routes raw uploads to a launcher Lambda that starts a parameterized Glue job run.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
