# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
Keep orchestration minimal: S3 `ObjectCreated` invokes Lambda directly, and Lambda emits metrics/logs for observability.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
