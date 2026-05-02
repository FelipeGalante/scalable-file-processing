# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
Dispatcher adds tiny overhead but removes expensive OCC collision churn.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
