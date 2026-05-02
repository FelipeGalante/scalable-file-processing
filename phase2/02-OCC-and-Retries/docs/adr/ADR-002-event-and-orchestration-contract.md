# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
Parallel invocations are allowed; conflict resolution is handled through compare-and-set conditions plus retries.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
