# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Both lanes emit normalized delta payloads into a unified global queue.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
