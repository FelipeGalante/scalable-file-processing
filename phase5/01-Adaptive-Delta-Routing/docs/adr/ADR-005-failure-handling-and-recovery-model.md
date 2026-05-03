# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Idempotent transactional global commits absorb retries across both compute paradigms.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
