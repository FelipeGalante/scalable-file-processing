# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 01-Dynamic-Growth workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
Use Lambda delta processing driven by S3 events, reading only the appended byte range.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
