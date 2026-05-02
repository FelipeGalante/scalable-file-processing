# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 05-Athena-Partition-Projection workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

## Decision
Keep Athena query engine and optimize metadata access through partition projection.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
