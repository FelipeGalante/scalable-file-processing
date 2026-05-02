# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
Job state is tracked by Glue run IDs and object-level input/output lineage.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
