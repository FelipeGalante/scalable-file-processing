# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
DynamoDB item adds a `version` field used in `ConditionExpression` writes.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
