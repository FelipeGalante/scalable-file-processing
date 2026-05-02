# 05-Athena-Partition-Projection

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Scale analytical reads over large partitioned datasets without crawler overhead or partition registration bottlenecks.

- Partition metadata should not require frequent Glue updates.
- Query pruning must remain effective by date hierarchy.
- Year range should avoid near-term rollover maintenance.

## Why This Architecture Fits This Phase
Keep Athena query engine and optimize metadata access through partition projection.

Projection removes active partition-discovery orchestration in favor of computed path inference.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Partition existence is inferred from projection rules and storage templates, not eagerly materialized entries.

Partitioned Parquet layout follows `year/month/day` hierarchy for selective scans.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Removes crawler cost and reduces metadata round trips for high-concurrency query workloads.

## Solution Fit Assessment
### Current Fit
- Projection properties are configured on the external table.
- Partitioned path template aligns with query patterns.
- Design targets metadata efficiency directly.

### Improvements Applied in This Pass
- Extended projection year range to `2024-2100` to avoid early maintenance drift.
- README now explains partition inference tradeoffs and failure modes.
- Diagram now shows partition template and metadata-free path resolution.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
