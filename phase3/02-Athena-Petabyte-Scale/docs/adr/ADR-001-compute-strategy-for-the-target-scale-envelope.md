# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 02-Athena-Petabyte-Scale workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
Use Athena as the distributed aggregation engine over Glue-cataloged S3 data.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
