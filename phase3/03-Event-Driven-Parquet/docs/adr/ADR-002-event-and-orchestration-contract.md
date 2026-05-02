# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
Raw upload events trigger conversion and write processed artifacts into a query-optimized zone.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
