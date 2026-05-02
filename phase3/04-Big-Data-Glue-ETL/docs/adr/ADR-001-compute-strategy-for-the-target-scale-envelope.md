# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 04-Big-Data-Glue-ETL workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

## Decision
Use AWS Glue Spark jobs for distributed text-to-Parquet conversion.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
