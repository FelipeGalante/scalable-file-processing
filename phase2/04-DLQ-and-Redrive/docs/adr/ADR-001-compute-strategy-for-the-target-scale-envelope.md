# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 04-DLQ-and-Redrive workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

## Decision
Keep FIFO processor model and add DLQ handling plus redrive governance.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
