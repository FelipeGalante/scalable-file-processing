# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Shared DynamoDB state stores per-file progress and global aggregate with OCC + message-id dedupe.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
