# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
Runtime state stays in-memory per invocation only (`sum`, `count`, current line buffer), because input is immutable and single-pass.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
