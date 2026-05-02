# 01-Kilobyte-Megabyte-Scale

## Architecture Diagram
![Architecture Diagram](./architecture.png)

## Problem and Constraints
Compute the average of newline-delimited 4-digit integers from a static S3 file in the KB/MB range with predictable latency.

- No full-file buffering in memory.
- Latency should stay low for small uploads.
- Math should remain safe as input counts grow.

## Why This Architecture Fits This Phase
Use a single S3-triggered Lambda that streams the object and computes `sum/count` in one pass.

Keep orchestration minimal: S3 `ObjectCreated` invokes Lambda directly, and Lambda emits metrics/logs for observability.

This design aligns with the phase intent by keeping correctness boundaries explicit while evolving only the layers that become bottlenecks at the new scale.

## End-to-End Execution Flow
1. Ingestion event is emitted from the source storage update.
2. Routing/orchestration layer receives the event and applies phase-specific flow controls.
3. Compute layer processes input or delta payload according to this project's strategy.
4. State and/or result artifacts are updated using the project's consistency model.
5. Observability and recovery signals are emitted for operations.

## Data and State Model
Runtime state stays in-memory per invocation only (`sum`, `count`, current line buffer), because input is immutable and single-pass.

Consume plain text lines and parse each token as `BigInt` for accumulation safety.

## Failure Modes and Mitigations
| Failure Mode | Mitigation |
| --- | --- |
| Upstream delivery spikes | Queueing/buffering/orchestration controls absorb pressure before compute overload. |
| Partial or repeated execution | Idempotent state transitions and bounded retries preserve correctness. |
| Data quality/runtime parsing issues | Explicit logging and controlled failure semantics isolate bad inputs for replay or remediation. |

## Cost, Performance, and Scaling Notes
At KB/MB scale, stream Lambda avoids service orchestration overhead and provides the lowest cost-per-event.

## Solution Fit Assessment
### Current Fit
- Streaming logic already avoids loading full objects.
- `BigInt` arithmetic prevents integer overflow during accumulation.
- Direct S3 trigger is appropriate for this scale envelope.

### Improvements Applied in This Pass
- Documentation now explicitly defines parsing/error behavior and operational boundaries.
- Architecture diagram now separates ingestion, compute, and observability concerns.
- Fine-grained ADR set captures why this simple path is intentionally preferred.

## ADR Index
| ADR | Title | Summary |
| --- | --- | --- |
| ADR-001 | [Compute Strategy for the Target Scale Envelope](./docs/adr/ADR-001-compute-strategy-for-the-target-scale-envelope.md) | Defines the primary compute engine and why it matches this scale range. |
| ADR-002 | [Event and Orchestration Contract](./docs/adr/ADR-002-event-and-orchestration-contract.md) | Captures the event flow and asynchronous boundaries between services. |
| ADR-003 | [State Model and Concurrency Control](./docs/adr/ADR-003-state-model-and-concurrency-control.md) | Documents where state lives and how concurrent updates stay correct. |
| ADR-004 | [Data Contract and Storage Layout](./docs/adr/ADR-004-data-contract-and-storage-layout.md) | Defines payload shape, serialization, and storage/partition conventions. |
| ADR-005 | [Failure Handling and Recovery Model](./docs/adr/ADR-005-failure-handling-and-recovery-model.md) | Specifies failure containment, retries, and replay/recovery behavior. |
| ADR-006 | [Cost and Performance Tradeoff](./docs/adr/ADR-006-cost-and-performance-tradeoff.md) | Records the chosen economic/performance posture for this phase. |
