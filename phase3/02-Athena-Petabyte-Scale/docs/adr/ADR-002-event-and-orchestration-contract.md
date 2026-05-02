# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
Execution becomes query-driven: table metadata + SQL replaces explicit mapper orchestration.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
