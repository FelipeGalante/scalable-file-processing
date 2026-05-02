# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
State is represented by dataset partitions and query artifacts rather than workflow execution trees.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
