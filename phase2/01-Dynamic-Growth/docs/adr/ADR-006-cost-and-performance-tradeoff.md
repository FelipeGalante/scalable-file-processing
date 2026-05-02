# ADR-006: Cost and Performance Tradeoff

## Status
Accepted

## Context
Different scale bands require different cost-vs-latency tradeoffs; over-optimizing for one regime harms another.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
Delta-only reads make runtime cost grow with append size, not total file size.

## Consequences
The architecture remains economically coherent for this phase, with clear criteria for when to evolve.
