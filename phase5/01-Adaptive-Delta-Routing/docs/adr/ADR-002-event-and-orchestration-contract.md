# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Fast lane goes through FIFO Lambda processing; heavy lane fans out mappers and reducer via Step Functions.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
