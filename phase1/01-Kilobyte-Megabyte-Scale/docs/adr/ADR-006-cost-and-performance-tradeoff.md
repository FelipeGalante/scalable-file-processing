# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
At KB/MB scale, stream Lambda avoids service orchestration overhead and provides the lowest cost-per-event.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
