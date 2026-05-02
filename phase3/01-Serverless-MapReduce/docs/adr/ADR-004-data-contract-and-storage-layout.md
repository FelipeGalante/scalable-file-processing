# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Mapper emits `sum/count` partials with `BigInt` serialized as strings for JSON compatibility.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
