# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

## Decision
Invalid partition filters fail fast at query level instead of hidden crawler drift.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
