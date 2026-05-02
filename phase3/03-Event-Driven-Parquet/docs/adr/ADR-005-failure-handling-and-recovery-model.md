# ADR-005: Failure Handling and Recovery Model

## Status
Accepted

## Context
At scale, retries and partial failures are expected rather than exceptional, so recovery paths must be designed in advance.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
Failed conversions are retried by event source semantics; invalid records are logged and isolated.

## Consequences
Operational resilience improves, but monitoring and runbook quality become critical for timely recovery.
