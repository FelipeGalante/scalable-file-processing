# 03-EventBridge-SQS-FIFO

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Eliminate race conditions by enforcing strict per-file event ordering before compute starts.

- S3 cannot target FIFO queues directly.
- Ordering must be maintained per file key.
- Processor should run without OCC complexity.

## Why This Architecture Fits This Phase
Retain Lambda processing but move concurrency control into queueing infrastructure.

S3 -> EventBridge -> Dispatcher Lambda -> SQS FIFO -> Processor Lambda.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
DynamoDB stores running state but no longer requires OCC condition writes for same-file sequencing.

Dispatcher propagates canonical file identity as FIFO `MessageGroupId`.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Dispatcher adds tiny overhead but removes expensive OCC collision churn.

## Solution Fit Assessment
### Current Fit
- Pipeline correctly introduces dispatcher to bridge S3 and FIFO constraints.
- Per-file `MessageGroupId` enforces serialized processing.
- Processor logic is simplified after moving ordering to infrastructure.

### Improvements Applied in This Pass
- Docs now detail ordering contract and message-group key derivation.
- ADRs capture why infrastructure ordering supersedes OCC for this phase.
- Diagram now includes explicit sequencing and queue handoff stages.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
