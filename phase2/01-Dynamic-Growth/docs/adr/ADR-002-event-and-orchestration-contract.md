# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
Each upload event invokes one processor that reads current file size, computes delta range, and updates state.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
