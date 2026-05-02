# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

## Decision
CloudWatch alarm plus redrive allow policy supports safe operational recovery.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
