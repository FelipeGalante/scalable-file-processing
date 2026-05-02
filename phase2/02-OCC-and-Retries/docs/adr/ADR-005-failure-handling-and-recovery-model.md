# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
On OCC conflict, Lambda refetches state and retries with backoff; hard-fail after bounded attempts.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
