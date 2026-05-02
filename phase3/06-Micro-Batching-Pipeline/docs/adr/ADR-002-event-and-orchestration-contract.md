# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

## Decision
S3 events are queued, batched (`size/window`), and forwarded to Step Functions in fire-and-forget mode.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
