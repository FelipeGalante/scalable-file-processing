# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

## Decision
Business state remains in DynamoDB; operational state is represented by main-queue/DLQ depth and alarm signals.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
