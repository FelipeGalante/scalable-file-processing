# Phase 2: Dynamic Single File Processing

## Requirements and Constraints
- Maintain a running average for a file that keeps growing over time.
- Process only new bytes and avoid re-reading historical data.
- Protect correctness under bursty concurrent updates and retries.

## Evolution Story
Phase 2 adds durable state and strict event ordering. The design progresses from incremental range reads to OCC conflict handling, then to EventBridge + SQS FIFO for sequencing, and finally DLQ/redrive for operational recovery.

## Projects
### 1. [01-Dynamic-Growth](./01-Dynamic-Growth/README.md)
![01-Dynamic-Growth](./01-Dynamic-Growth/architecture.png)

This project introduces persistent running state for dynamic files. Instead of recomputing averages from byte zero on every append, the processor reads only newly written ranges and updates cumulative counters in DynamoDB.

It is the minimal viable dynamic design and intentionally exposes concurrency risk, which is then solved by OCC and queue ordering in subsequent projects.

### 2. [02-OCC-and-Retries](./02-OCC-and-Retries/README.md)
![02-OCC-and-Retries](./02-OCC-and-Retries/architecture.png)

This project hardens the dynamic state model with optimistic concurrency control. Each update validates a version token before commit, and retries if another invocation committed first.

It improves correctness but still spends compute budget on conflicts under high concurrency, motivating the FIFO-ordered queue architecture in the next step.

### 3. [03-EventBridge-SQS-FIFO](./03-EventBridge-SQS-FIFO/README.md)
![03-EventBridge-SQS-FIFO](./03-EventBridge-SQS-FIFO/architecture.png)

This project moves concurrency control out of application retries and into the event pipeline itself. A lightweight dispatcher translates S3 events into FIFO messages grouped by file key, guaranteeing in-order processing for each dynamic file.

By serializing updates before execution, the processor becomes simpler and more predictable than OCC-heavy flows, especially under bursty append patterns.

### 4. [04-DLQ-and-Redrive](./04-DLQ-and-Redrive/README.md)
![04-DLQ-and-Redrive](./04-DLQ-and-Redrive/architecture.png)

This project adds operational fault tolerance to FIFO-ordered processing. Repeatedly failing events are isolated in a FIFO dead-letter queue so healthy updates can continue, avoiding long-lived stalls in active message groups.

It also formalizes recovery through redrive policies and alerting, turning queue failure handling into an explicit architecture concern rather than an ad-hoc operational task.
