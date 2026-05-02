# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
EventBridge + dispatcher + FIFO isolates file-local ordering; global delta queue batches updates for shared-state commits.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
