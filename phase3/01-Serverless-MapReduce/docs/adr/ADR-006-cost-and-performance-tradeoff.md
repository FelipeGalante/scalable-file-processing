# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Strong for moderate-to-high fan-out; eventually superseded by Athena at extreme cardinality.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
