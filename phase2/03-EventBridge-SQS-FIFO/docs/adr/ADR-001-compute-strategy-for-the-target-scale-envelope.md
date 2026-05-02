# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 03-EventBridge-SQS-FIFO workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

## Decision
Retain Lambda processing but move concurrency control into queueing infrastructure.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
