# ADR-008: Transactional Idempotency for Exactly-Once Global Math

## Status
Accepted

## Context
SQS/Lambda retry and redelivery behavior can replay valid messages.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Use DynamoDB transactional writes to update aggregate state and record processed message IDs atomically.

## Consequences
Double counting is prevented, with a moderate increase in transaction complexity and storage footprint.
