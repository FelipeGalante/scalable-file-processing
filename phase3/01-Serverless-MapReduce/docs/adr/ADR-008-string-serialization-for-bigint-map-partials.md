# ADR-008: String Serialization for BigInt Map Partials

## Status
Accepted

## Context
Native JSON payloads do not preserve JavaScript `BigInt` directly.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Serialize partial sums/counts as strings in mapper outputs and rehydrate in reducer.

## Consequences
Precision is preserved end-to-end, at the cost of explicit conversion logic.
