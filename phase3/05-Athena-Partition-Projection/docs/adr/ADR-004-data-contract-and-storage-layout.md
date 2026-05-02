# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

## Decision
Partitioned Parquet layout follows `year/month/day` hierarchy for selective scans.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
