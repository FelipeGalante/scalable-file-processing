# ADR-004: Data Contract and Storage Layout

## Status
Accepted

## Context
Query efficiency and interoperability depend on stable data contracts and physical storage layout decisions.

Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

## Decision
Incremental line parsing over HTTP `Range` reads prevents full-file transfer and keeps memory bounded.

## Consequences
Downstream consumers gain predictability and performance, but producer evolution must preserve contract compatibility.
