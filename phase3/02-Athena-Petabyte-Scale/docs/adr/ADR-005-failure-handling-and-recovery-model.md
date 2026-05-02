# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
Query-state signaling allows retries and diagnostics without replaying custom map orchestration logic.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
