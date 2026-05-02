# 01-Decoupled-Delta-Aggregation

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Maintain an accurate global running average while many dynamic files update concurrently, without collapsing on shared-state contention.

- Per-file ordering must be preserved to compute deltas correctly.
- Global shared-state writes must be contention-aware and idempotent.
- Duplicate delivery cannot cause double counting.

## Why This Architecture Fits This Phase
Split into two compute planes: per-file delta processors and decoupled global aggregator.

EventBridge + dispatcher + FIFO isolates file-local ordering; global delta queue batches updates for shared-state commits.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
DynamoDB tracks per-file progress plus global aggregate with OCC versioning and processed-message idempotency keys.

Processors emit compact `{deltaSum, deltaCount}` messages to aggregation queue.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Batching global updates reduces write amplification and hot-partition pressure dramatically.

## Solution Fit Assessment
### Current Fit
- Dual-queue decoupling architecture is implemented.
- Aggregator uses transactional + OCC + idempotency semantics.
- Per-file FIFO sequencing protects delta extraction correctness.

### Improvements Applied in This Pass
- README now documents write-contestion rationale and transactional invariants.
- ADRs now decompose ordering, aggregation, and idempotency into separate decisions.
- Diagram now visualizes both compute planes and exactly-once guardrail path.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
| ADR-007 | [Unified Delta Sink for Global Aggregation](./docs/adr/ADR-007-unified-delta-sink-for-global-aggregation.md) | Converges all compute lanes into one normalized delta queue. |
| ADR-008 | [Transactional Idempotency for Exactly-Once Global Math](./docs/adr/ADR-008-transactional-idempotency-for-exactly-once-global-math.md) | Guards global state from duplicate message effects. |
