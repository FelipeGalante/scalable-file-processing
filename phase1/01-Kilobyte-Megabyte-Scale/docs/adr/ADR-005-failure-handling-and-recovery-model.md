# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
Reject malformed lines with explicit logging, fail the invocation on unrecoverable S3 read issues, and rely on Lambda retry semantics for transient platform faults.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
