# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
Parquet encoding with typed numeric columns lowers bytes scanned and improves query efficiency.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
