# 02-OCC-and-Retries

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Preserve correctness when concurrent append events race to update the same running-state record.

- No lost updates under concurrent reads/writes.
- Retry loop must stay bounded and deterministic.
- State item must carry a conflict-detection marker.

## Why This Architecture Fits This Phase
Keep the delta Lambda model but add optimistic concurrency checks on state writes.

Parallel invocations are allowed; conflict resolution is handled through compare-and-set conditions plus retries.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
DynamoDB item adds a `version` field used in `ConditionExpression` writes.

Delta payload semantics remain unchanged from dynamic-growth baseline.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
This adds write contention overhead but avoids immediate infrastructure complexity while concurrency remains moderate.

## Solution Fit Assessment
### Current Fit
- Versioned OCC write path is implemented and covered by tests.
- Retry logic prevents immediate corruption from stale writes.
- State precision and delta semantics remain intact.

### Improvements Applied in This Pass
- Docs now frame OCC as an intermediate stage, not end-state for high concurrency.
- ADR split clarifies contention tradeoff versus strict queue ordering.
- Diagram now highlights conflict detection and retry boundary.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
