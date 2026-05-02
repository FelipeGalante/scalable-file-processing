# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Workflow-level retries and task isolation contain mapper failures without collapsing entire orchestration.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
