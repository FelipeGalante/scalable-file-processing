# ADR-002: Event and Orchestration Contract

## Status
Accepted

## Context
As volume increases, correctness depends on explicit orchestration boundaries, delivery contracts, and callback semantics.

Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

## Decision
Main FIFO routes poison messages to FIFO DLQ after bounded receive attempts.

## Consequences
The system becomes easier to reason about operationally, but orchestration hops add cross-service dependency management.
