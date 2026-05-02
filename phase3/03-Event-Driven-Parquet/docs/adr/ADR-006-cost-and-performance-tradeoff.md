# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

## Decision
Upfront conversion spend is offset by significant recurring Athena query savings.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
