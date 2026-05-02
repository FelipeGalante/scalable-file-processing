# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
DynamoDB stores running state but no longer requires OCC condition writes for same-file sequencing.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
