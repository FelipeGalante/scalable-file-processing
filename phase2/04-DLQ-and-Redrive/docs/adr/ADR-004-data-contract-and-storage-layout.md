# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

## Decision
Failed messages are preserved in original payload form for deterministic replay.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
