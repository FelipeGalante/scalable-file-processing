# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
DynamoDB stores `lastProcessedByte`, `runningSum`, and `runningCount` as durable running state.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
