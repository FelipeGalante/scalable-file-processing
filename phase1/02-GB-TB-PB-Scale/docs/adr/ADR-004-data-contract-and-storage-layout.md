# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Schema-on-read maps text records into a Glue table queried through SQL.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
