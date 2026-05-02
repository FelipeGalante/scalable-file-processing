# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Query execution identity is externalized via Athena execution IDs and result artifacts in S3.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
