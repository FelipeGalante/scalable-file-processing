# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

## Decision
Best at extreme scale when bytes-scanned economics outperform custom execution fleets.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
