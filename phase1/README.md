# Phase 1: Static Single File Processing

## Requirements and Constraints
- Calculate the average of 4-digit numbers from a single static object in Amazon S3.
- Support a broad file-size envelope, from kilobytes to petabytes.
- Respect AWS Lambda execution limits and avoid long-lived idle compute.

## Evolution Story
Phase 1 establishes the baseline split between direct stream processing and delegated distributed SQL. At small sizes, stream-oriented Lambda processing is fastest and cheapest. At very large sizes, we switch Node.js into orchestration mode and hand heavy scanning to Athena.

## Projects
### 1. [01-Kilobyte-Megabyte-Scale](./01-Kilobyte-Megabyte-Scale/README.md)
![01-Kilobyte-Megabyte-Scale](./01-Kilobyte-Megabyte-Scale/architecture.png)

This project is the baseline architecture for static, small objects where orchestration overhead would cost more than the computation itself. S3 event notifications invoke a single Lambda that processes the file as a stream, computing sum and count without buffering the full payload.

The design emphasizes deterministic behavior and low operational complexity: no external coordination state, no distributed fan-out, and no long-running services. It deliberately optimizes for low latency, low cost, and clear failure semantics.

### 2. [02-GB-TB-PB-Scale](./02-GB-TB-PB-Scale/README.md)
![02-GB-TB-PB-Scale](./02-GB-TB-PB-Scale/architecture.png)

This project introduces the first compute paradigm shift: Node.js stops doing bulk data reduction directly and instead orchestrates Athena as the distributed scan engine. The architecture uses a trigger Lambda to start SQL execution and an EventBridge callback to process successful completion asynchronously.

This pattern sidesteps Lambda runtime ceilings and eliminates paid idle wait loops. It establishes the asynchronous orchestration model that later phases reuse for long-running and high-volume operations.
