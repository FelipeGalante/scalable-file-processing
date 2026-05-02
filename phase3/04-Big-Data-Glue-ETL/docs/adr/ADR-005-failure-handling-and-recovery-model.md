# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
Glue run failures remain isolated per file and can be retried or replayed operationally.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
