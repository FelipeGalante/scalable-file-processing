# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
State is materialized through object promotion from raw bucket to processed bucket.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
