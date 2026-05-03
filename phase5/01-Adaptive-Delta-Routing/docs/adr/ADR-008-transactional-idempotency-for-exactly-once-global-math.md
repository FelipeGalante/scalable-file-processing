# ADR-008: Transactional Idempotency for Exactly-Once Global Math

## Status
Accepted

## Context
SQS/Lambda retry and redelivery behavior can replay valid messages.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Use DynamoDB transactional writes to update aggregate state and record processed message IDs atomically.

## Consequences
Double counting is prevented, with a moderate increase in transaction complexity and storage footprint.
