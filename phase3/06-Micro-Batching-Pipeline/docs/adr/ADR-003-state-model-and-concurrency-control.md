# ADR-003: State Model and Concurrency Control

## Status
Accepted

## Context
Dynamic growth and distributed fan-out create race conditions unless state and write semantics are explicit.

Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

## Decision
Queue depth and batching windows form the flow-control state for ingestion pressure.

## Consequences
Correctness is durable across retries and concurrency, but state schema and write policies must be maintained carefully.
