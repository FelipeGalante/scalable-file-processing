# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
External table definitions provide typed access to raw or converted datasets.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
