# 06-Micro-Batching-Pipeline

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Absorb high event concurrency and protect downstream ETL/query systems from burst-driven throttling.

- Need bounded batch size and batching window controls.
- Downstream pipeline start should be asynchronous and durable.
- Pipeline contract should expose explicit stage boundaries.

## Why This Architecture Fits This Phase
Use SQS buffering and EventBridge Pipes to launch batched workflow executions.

S3 events are queued, batched (`size/window`), and forwarded to Step Functions in fire-and-forget mode.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Queue depth and batching windows form the flow-control state for ingestion pressure.

Batched event payloads represent a micro-batch contract for downstream ETL and query stages.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Micro-batching reduces orchestration churn and throttling retries at peak upload rates.

## Solution Fit Assessment
### Current Fit
- S3 -> SQS -> EventBridge Pipe topology is implemented.
- Batch-size/window controls are configured for backpressure.
- Asynchronous Step Functions invocation contract is in place.

### Improvements Applied in This Pass
- Replaced single placeholder state with explicit multi-stage pipeline states.
- README now explains buffering semantics and downstream protection goals.
- Diagram now models queue buffering, batching, and staged workflow submission.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
