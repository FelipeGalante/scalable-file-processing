# Phase 4: Dynamic M-to-N Files

## Requirements and Constraints
- Maintain an accurate global running average while many files grow concurrently.
- Prevent hot-partition collapse on shared global state updates.
- Guarantee idempotent aggregation under retries and duplicate delivery.

## Evolution Story
Phase 4 decouples per-file delta extraction from global aggregation. FIFO isolation enforces file-local ordering, while a second aggregation queue and transactional/idempotent updates reduce lock contention and preserve correctness at high concurrency.

## Projects
### 1. [01-Decoupled-Delta-Aggregation](./01-Decoupled-Delta-Aggregation/README.md)
![01-Decoupled-Delta-Aggregation](./01-Decoupled-Delta-Aggregation/architecture.png)

This project solves the central scaling problem of dynamic multi-file aggregation: thousands of per-file updates cannot safely write the same global record directly. The design isolates per-file sequencing from global updates by introducing a second aggregation queue.

File processors compute only incremental deltas and publish compact messages. A dedicated aggregator consumes batches, applies optimistic concurrency control, and records idempotency markers transactionally so retries cannot inflate global metrics.

The architecture is deliberately decoupled to turn concurrency chaos into predictable throughput, while keeping mathematical correctness intact under retries and duplicate delivery.
