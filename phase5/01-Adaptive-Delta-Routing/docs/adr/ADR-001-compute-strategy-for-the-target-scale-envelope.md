# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 01-Adaptive-Delta-Routing workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Smart router selects fast Lambda lane or heavy Step Functions distributed lane based on delta size.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
