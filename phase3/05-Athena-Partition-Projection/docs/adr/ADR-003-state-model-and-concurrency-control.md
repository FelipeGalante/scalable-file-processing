# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

## Decision
Partition existence is inferred from projection rules and storage templates, not eagerly materialized entries.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
