# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

## Decision
Batching global updates reduces write amplification and hot-partition pressure dramatically.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
