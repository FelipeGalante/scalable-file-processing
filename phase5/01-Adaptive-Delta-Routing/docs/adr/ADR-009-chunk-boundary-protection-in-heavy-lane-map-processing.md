# ADR-009: Chunk Boundary Protection in Heavy-Lane Map Processing

## Status
Accepted

## Context
Large deltas are processed in parallel byte ranges, which can cut records at chunk boundaries.

Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

## Decision
Use boundary-aware mapper logic that reads overlap windows and reconciles line starts/ends deterministically.

## Consequences
Massive deltas can be parallelized without double counting or data loss, at the cost of more complex mapper logic.
