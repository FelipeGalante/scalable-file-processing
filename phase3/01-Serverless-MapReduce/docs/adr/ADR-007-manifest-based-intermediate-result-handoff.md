# ADR-007: Manifest-Based Intermediate Result Handoff

## Status
Accepted

## Context
Distributed map fan-out can generate a large intermediate result set that does not fit comfortably into state payload limits.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Persist map outputs via Step Functions ResultWriter to S3 and pass only manifest location to the reducer.

## Consequences
Workflow stability improves at scale, with the tradeoff of managing extra storage artifacts.
