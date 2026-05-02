# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
S3 -> EventBridge -> Dispatcher Lambda -> SQS FIFO -> Processor Lambda.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
