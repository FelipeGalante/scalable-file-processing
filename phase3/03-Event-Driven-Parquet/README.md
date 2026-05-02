# 03-Event-Driven-Parquet

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Reduce Athena scan cost by converting raw row-oriented text into columnar Parquet immediately after ingestion.

- Conversion must be event-driven and incremental.
- Parquet schema must stay compatible with downstream query engines.
- Lambda ephemeral storage limits must be respected.

## Why This Architecture Fits This Phase
Use Lambda conversion workers for raw-to-Parquet transformation on upload events.

Raw upload events trigger conversion and write processed artifacts into a query-optimized zone.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
State is materialized through object promotion from raw bucket to processed bucket.

Parquet encoding with typed numeric columns lowers bytes scanned and improves query efficiency.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Upfront conversion spend is offset by significant recurring Athena query savings.

## Solution Fit Assessment
### Current Fit
- Conversion Lambda and Parquet emission are implemented.
- Raw and processed zones are clearly separated.
- Design aligns with Athena cost optimization goals.

### Improvements Applied in This Pass
- README now explains lifecycle from ingest to query zone in detail.
- ADRs now separate format strategy from orchestration strategy.
- Diagram now shows dual-zone storage and conversion boundary.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
