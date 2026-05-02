# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Transactional writes and message-id dedupe prevent double counting during retries/redelivery.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
