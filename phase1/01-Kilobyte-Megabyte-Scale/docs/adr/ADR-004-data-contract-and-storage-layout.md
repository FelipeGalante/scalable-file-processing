# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
Consume plain text lines and parse each token as `BigInt` for accumulation safety.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
