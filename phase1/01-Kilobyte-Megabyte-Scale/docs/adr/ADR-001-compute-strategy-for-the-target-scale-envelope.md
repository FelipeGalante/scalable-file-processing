# ADR-001: Compute Strategy for the Target Scale Envelope

## Status
Accepted

## Context
The 01-Kilobyte-Megabyte-Scale workload has a specific scale envelope and performance profile that makes naive one-size-fits-all compute inefficient or unsafe.

Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

## Decision
Use a single S3-triggered Lambda that streams the object and computes `sum/count` in one pass.

## Consequences
Compute selection stays aligned to workload shape, but future scale shifts may require superseding this ADR.
