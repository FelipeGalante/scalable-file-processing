# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 01-Decoupled-Delta-Aggregation workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Split into two compute planes: per-file delta processors and decoupled global aggregator.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
