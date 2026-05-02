# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
SQS retry mechanics handle transient processing failures while preserving group order.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
