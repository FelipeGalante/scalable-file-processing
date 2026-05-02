# 01-Serverless-MapReduce

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Compute a global average across N immutable files by distributing mapping work and reducing results safely.

- Support high fan-out while staying within Step Functions payload limits.
- Preserve numeric precision across mapper and reducer boundaries.
- Avoid giant in-memory result arrays at orchestration layer.

## Why This Architecture Fits This Phase
Use Step Functions Distributed Map for mapper fan-out and a reducer Lambda for final aggregation.

State machine reads chunk/file list, invokes mappers in parallel, persists mapper outputs via ResultWriter, then invokes reducer.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Intermediate map outputs are externalized to S3 manifest artifacts to prevent payload bloat.

Mapper emits `sum/count` partials with `BigInt` serialized as strings for JSON compatibility.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Strong for moderate-to-high fan-out; eventually superseded by Athena at extreme cardinality.

## Solution Fit Assessment
### Current Fit
- Distributed Map and reducer contract are implemented.
- ResultWriter manifest pattern is correctly used to avoid oversized payloads.
- Precision-safe aggregation path is present.

### Improvements Applied in This Pass
- README now documents fan-out boundaries and state-machine contracts thoroughly.
- ADR set now captures manifest-driven aggregation and serialization strategy.
- Diagram now separates orchestration, map, manifest, and reduce domains.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
| ADR-007 | [Manifest-Based Intermediate Result Handoff](./docs/adr/ADR-007-manifest-based-intermediate-result-handoff.md) | Avoids oversized workflow payloads by externalizing mapper outputs to S3. |
| ADR-008 | [String Serialization for BigInt Map Partials](./docs/adr/ADR-008-string-serialization-for-bigint-map-partials.md) | Prevents numeric loss across JSON workflow boundaries. |
