# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Failed Athena states are filtered out from success rule targets; result Lambda exits if execution context is missing.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
