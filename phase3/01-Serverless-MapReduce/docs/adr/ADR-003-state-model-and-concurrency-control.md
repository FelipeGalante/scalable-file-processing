# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Intermediate map outputs are externalized to S3 manifest artifacts to prevent payload bloat.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
