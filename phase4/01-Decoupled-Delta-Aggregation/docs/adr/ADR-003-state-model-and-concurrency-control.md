# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
DynamoDB tracks per-file progress plus global aggregate with OCC versioning and processed-message idempotency keys.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
