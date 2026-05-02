# 04-DLQ-and-Redrive

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Prevent head-of-line blocking when one FIFO message keeps failing, while preserving recoverability.

- FIFO queue failures can stall subsequent messages in the same group.
- Dead-letter queue type must match FIFO semantics.
- Operations need a controlled redrive path.

## Why This Architecture Fits This Phase
Keep FIFO processor model and add DLQ handling plus redrive governance.

Main FIFO routes poison messages to FIFO DLQ after bounded receive attempts.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Business state remains in DynamoDB; operational state is represented by main-queue/DLQ depth and alarm signals.

Failed messages are preserved in original payload form for deterministic replay.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
DLQ reduces repeated failure spend and keeps healthy traffic flowing.

## Solution Fit Assessment
### Current Fit
- Main queue + FIFO DLQ are configured with bounded retries.
- Redrive allow policy is present for controlled replay.
- Alarming path exists for early operator intervention.

### Improvements Applied in This Pass
- README now covers poison-pill behavior and replay tradeoffs in detail.
- ADRs now separate reliability controls from compute controls.
- Diagram now includes failure lane and recovery lane explicitly.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
