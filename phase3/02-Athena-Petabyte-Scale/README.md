# 02-Athena-Petabyte-Scale

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Aggregate across very large static file sets where explicit map orchestration is no longer cost-effective.

- Avoid orchestrating massive Lambda fan-out manually.
- Enable schema-on-read over S3 object sets.
- Keep compute serverless and highly parallel.

## Why This Architecture Fits This Phase
Use Athena as the distributed aggregation engine over Glue-cataloged S3 data.

Execution becomes query-driven: table metadata + SQL replaces explicit mapper orchestration.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
State is represented by dataset partitions and query artifacts rather than workflow execution trees.

External table definitions provide typed access to raw or converted datasets.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Best at extreme scale when bytes-scanned economics outperform custom execution fleets.

## Solution Fit Assessment
### Current Fit
- Glue catalog and external table mapping are in place.
- Query-centric architecture aligns with petabyte-scale requirement.
- Service set remains minimal and serverless.

### Improvements Applied in This Pass
- Expanded docs now explain migration rationale from map/reduce to SQL engine.
- ADRs now isolate schema-on-read and compute-delegation decisions.
- Diagram now adds explicit metadata and query-result boundaries.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
