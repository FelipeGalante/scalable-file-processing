# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
Invocation failures rely on platform retry; state updates remain explicit and atomic at item level.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
