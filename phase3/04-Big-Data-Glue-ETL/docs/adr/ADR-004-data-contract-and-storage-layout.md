# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
Spark ETL writes typed Parquet outputs for downstream Athena use.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
