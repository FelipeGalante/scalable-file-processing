# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
Delta payload semantics remain unchanged from dynamic-growth baseline.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
