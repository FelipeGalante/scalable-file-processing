# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 02-GB-TB-PB-Scale workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

## Decision
Delegate large-scale scanning to Athena over S3-backed external tables in Glue.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
