# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 01-Serverless-MapReduce workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Compute a global average across N immutable files by distributing mapping work and reducing results safely.

## Decision
Use Step Functions Distributed Map for mapper fan-out and a reducer Lambda for final aggregation.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
