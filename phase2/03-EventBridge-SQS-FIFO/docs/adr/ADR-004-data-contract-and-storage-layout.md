# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
Dispatcher propagates canonical file identity as FIFO `MessageGroupId`.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
