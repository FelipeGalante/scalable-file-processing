# 01-Dynamic-Growth

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Maintain a running average for a single file that is continuously appended, without rescanning historical bytes.

- Processing must be proportional to new data only.
- State must survive between invocations.
- Precision must be preserved for long-running counters.

## Why This Architecture Fits This Phase
Use Lambda delta processing driven by S3 events, reading only the appended byte range.

Each upload event invokes one processor that reads current file size, computes delta range, and updates state.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
DynamoDB stores `lastProcessedByte`, `runningSum`, and `runningCount` as durable running state.

Incremental line parsing over HTTP `Range` reads prevents full-file transfer and keeps memory bounded.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Delta-only reads make runtime cost grow with append size, not total file size.

## Solution Fit Assessment
### Current Fit
- Range-based reads correctly avoid historical reprocessing.
- Durable state table captures all incremental counters.
- Design remains intentionally simple before adding concurrency isolation.

### Improvements Applied in This Pass
- README now defines dynamic-file invariants and delta contract explicitly.
- ADR set now separates state and compute decisions for future supersession.
- Architecture diagram includes state boundary and delta-range semantics.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
