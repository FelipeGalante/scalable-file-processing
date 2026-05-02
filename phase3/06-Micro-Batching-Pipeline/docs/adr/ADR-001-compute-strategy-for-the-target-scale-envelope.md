# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 06-Micro-Batching-Pipeline workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

## Decision
Use SQS buffering and EventBridge Pipes to launch batched workflow executions.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
