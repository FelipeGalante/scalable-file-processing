# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 02-OCC-and-Retries workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Preserve correctness when concurrent append events race to update the same running-state record.

## Decision
Keep the delta Lambda model but add optimistic concurrency checks on state writes.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
