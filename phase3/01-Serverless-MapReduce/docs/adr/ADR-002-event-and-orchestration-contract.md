# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
State machine reads chunk/file list, invokes mappers in parallel, persists mapper outputs via ResultWriter, then invokes reducer.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
