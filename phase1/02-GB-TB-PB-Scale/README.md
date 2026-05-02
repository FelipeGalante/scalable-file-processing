# 02-GB-TB-PB-Scale

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Compute the average for very large static files where sequential Lambda scanning would exceed practical runtime limits.

- Must avoid Lambda timeout exposure at GB/TB/PB scale.
- Do not hold compute while waiting for long-running scans.
- Keep orchestration event-driven and asynchronous.

## Why This Architecture Fits This Phase
Delegate large-scale scanning to Athena over S3-backed external tables in Glue.

Trigger Lambda starts the query; EventBridge listens for Athena completion and invokes a result Lambda.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Query execution identity is externalized via Athena execution IDs and result artifacts in S3.

Schema-on-read maps text records into a Glue table queried through SQL.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
Serverless SQL trades orchestration complexity for bytes-scanned billing and near-zero idle orchestration cost.

## Solution Fit Assessment
### Current Fit
- Athena + Glue shifts compute to distributed SQL as intended.
- Result handling is asynchronous through EventBridge.
- Data and results are isolated in dedicated S3 buckets.

### Improvements Applied in This Pass
- README and ADRs now document query lifecycle and event contract in detail.
- Architecture diagram now shows schema, query, result, and callback stages explicitly.
- Cross-phase positioning now clarifies why this replaces direct Lambda scanning.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
