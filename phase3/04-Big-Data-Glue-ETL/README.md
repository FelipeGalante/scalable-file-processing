# 04-Big-Data-Glue-ETL

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Handle very large individual files where Lambda-based conversion is no longer practical for ETL throughput.

- Need distributed ETL workers for large file transforms.
- Trigger path must stay event-driven.
- Job invocation permissions should be tightly scoped.

## Why This Architecture Fits This Phase
Use AWS Glue Spark jobs for distributed text-to-Parquet conversion.

EventBridge routes raw uploads to a launcher Lambda that starts a parameterized Glue job run.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Job state is tracked by Glue run IDs and object-level input/output lineage.

Spark ETL writes typed Parquet outputs for downstream Athena use.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Higher per-run startup overhead is justified for large payload efficiency and reliability.

## Solution Fit Assessment
### Current Fit
- Distributed Glue ETL path is implemented end-to-end.
- Launcher-based orchestration preserves event-driven contract.
- Script deployment and bucket zoning are correctly modeled.

### Improvements Applied in This Pass
- Scoped `glue:StartJobRun` permission to the specific Glue job ARN.
- Expanded docs now define when to choose Glue vs Lambda conversion.
- Diagram now separates orchestration, script assets, ETL compute, and outputs.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
