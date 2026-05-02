# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

## Decision
Batched event payloads represent a micro-batch contract for downstream ETL and query stages.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
