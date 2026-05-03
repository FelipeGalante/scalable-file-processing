# 01-Adaptive-Delta-Routing

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Process dynamic deltas across mixed file magnitudes by routing each update to the most appropriate compute lane while preserving one globally correct average.

- Small deltas need low-latency processing.
- Large deltas need distributed map/reduce with safe boundary handling.
- Both lanes must converge into one idempotent global aggregation model.

## Why This Architecture Fits This Phase
Smart router selects fast Lambda lane or heavy Step Functions distributed lane based on delta size.

Fast lane goes through FIFO Lambda processing; heavy lane fans out mappers and reducer via Step Functions.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Shared DynamoDB state stores per-file progress and global aggregate with OCC + message-id dedupe.

Both lanes emit normalized delta payloads into a unified global queue.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Adaptive laneing minimizes over-provisioning by matching workload size to compute strategy.

## Solution Fit Assessment
### Current Fit
- Smart router and dual-lane topology are implemented.
- Heavy lane uses distributed map + reducer with manifest handoff.
- Global aggregator reuses proven idempotent transactional pattern.

### Improvements Applied in This Pass
- README now clarifies lane contract, threshold intent, and convergence semantics.
- ADRs now detail chunk-boundary correctness and unified sink rationale.
- Diagram now explicitly visualizes dual lanes and convergence guardrails.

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
| ADR-009 | [Chunk Boundary Protection in Heavy-Lane Map Processing](./docs/adr/ADR-009-chunk-boundary-protection-in-heavy-lane-map-processing.md) | Ensures distributed byte-range mapping does not split numeric tokens incorrectly. |
