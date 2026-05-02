# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 03-Event-Driven-Parquet workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
Use Lambda conversion workers for raw-to-Parquet transformation on upload events.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
