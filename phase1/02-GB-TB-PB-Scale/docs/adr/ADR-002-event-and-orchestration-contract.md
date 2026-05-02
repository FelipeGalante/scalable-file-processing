# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Trigger Lambda starts the query; EventBridge listens for Athena completion and invokes a result Lambda.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
