# Scalable File Processing Architecture

This repository documents an iterative architecture evolution for calculating averages from newline-delimited numeric datasets as volume and concurrency increase from kilobytes to petabytes. Each phase introduces one major bottleneck, then applies a targeted architectural shift to preserve correctness and operational safety.

The progression is intentionally cumulative: direct stream processing evolves into asynchronous query orchestration, then into ordered event pipelines, distributed ETL, and finally adaptive multi-lane routing with transactional global aggregation. The goal is not only to scale throughput, but to keep mathematical integrity intact through retries, fan-out, and dynamic growth.

## Quick Start

1. `npm install`
2. `npm --prefix apps/dashboard-api install`
3. `npm --prefix apps/dashboard install`
4. `npm run dashboard:dev`

The dashboard runs as two local apps:

- Frontend: `http://localhost:5173`
- API: `http://localhost:7071`

## Operations Dashboard

The dashboard is a local control plane for LocalStack-backed integration runs and metrics. It provides four primary tabs:

- `Monitoring`: service health, run summaries, and recent run history.
- `Compare Projects`: side-by-side run comparison with duration deltas and CSV export.
- `Execution`: per-project execution workspace with code browsing, fixture selection, and live logs.
- `Platform`: LocalStack lifecycle, metrics ingestion, integration-suite execution, and command history.

### Zero-State to Active-State

- In zero-state, the dashboard shows "No runs ingested" empty states across Monitoring and Compare.
- After you run and ingest integration metrics, cards/tables populate with run IDs, statuses, pass/fail counts, duration trends, and comparison insights.

### Monitoring Dashboard Walkthrough

https://github.com/user-attachments/assets/96a060db-30d3-4f11-b4e4-b72947d0735e

### Dashboard Docs

- [Dashboard README](./apps/dashboard/README.md)
- [Dashboard API README](./apps/dashboard-api/README.md)

### Dashboard Commands

- `npm run dashboard:dev` to start API and frontend together.
- `npm run dashboard:web` to run only the frontend.
- `npm run dashboard:api` to run only the API.
- `npm run dashboard:ingest` to ingest discovered run artifacts into SQLite.
- `npm run dashboard:test` to run API and frontend dashboard tests.

## LocalStack and Integration Commands

- `npm run localstack:start`
- `npm run localstack:wait`
- `npm run localstack:seed`
- `npm run test:integration:all`
- `npm run localstack:stop`
- `npm run localstack:reset`

Defaults:

- `LOCAL_AWS_ENDPOINT=http://localhost:4566`
- `INTEGRATION_SEED_BUCKET=integration-seed-bucket`
- `INTEGRATION_FIXTURE_SIZE_GB=5`
- `INTEGRATION_RESEED=1` to force fixture re-upload

## Diagram Regeneration

1. `bash ./scripts/render-architectures.sh`

This command regenerates every project `architecture.png` from its `architecture.mmd` using Mermaid CLI and the local `logos` icon pack.

## Table of Contents

- [Phase 1: Static Single File Processing](./phase1/README.md)
  - [01-Kilobyte-Megabyte-Scale](./phase1/01-Kilobyte-Megabyte-Scale/README.md)
  - [02-GB-TB-PB-Scale](./phase1/02-GB-TB-PB-Scale/README.md)
- [Phase 2: Dynamic Single File Processing](./phase2/README.md)
  - [01-Dynamic-Growth](./phase2/01-Dynamic-Growth/README.md)
  - [02-OCC-and-Retries](./phase2/02-OCC-and-Retries/README.md)
  - [03-EventBridge-SQS-FIFO](./phase2/03-EventBridge-SQS-FIFO/README.md)
  - [04-DLQ-and-Redrive](./phase2/04-DLQ-and-Redrive/README.md)
- [Phase 3: 1-to-N Static Files](./phase3/README.md)
  - [01-Serverless-MapReduce](./phase3/01-Serverless-MapReduce/README.md)
  - [02-Athena-Petabyte-Scale](./phase3/02-Athena-Petabyte-Scale/README.md)
  - [03-Event-Driven-Parquet](./phase3/03-Event-Driven-Parquet/README.md)
  - [04-Big-Data-Glue-ETL](./phase3/04-Big-Data-Glue-ETL/README.md)
  - [05-Athena-Partition-Projection](./phase3/05-Athena-Partition-Projection/README.md)
  - [06-Micro-Batching-Pipeline](./phase3/06-Micro-Batching-Pipeline/README.md)
- [Phase 4: Dynamic M-to-N Files](./phase4/README.md)
  - [01-Decoupled-Delta-Aggregation](./phase4/01-Decoupled-Delta-Aggregation/README.md)
- [Phase 5: Adaptive Delta Routing](./phase5/README.md)
  - [01-Adaptive-Delta-Routing](./phase5/01-Adaptive-Delta-Routing/README.md)

## Individual Project Architectures

## Phase 1: Static Single File Processing

### [01-Kilobyte-Megabyte-Scale](./phase1/01-Kilobyte-Megabyte-Scale/README.md)

![01-Kilobyte-Megabyte-Scale](./phase1/01-Kilobyte-Megabyte-Scale/architecture.png)

This project is the baseline architecture for static, small objects where orchestration overhead would cost more than the computation itself. S3 event notifications invoke a single Lambda that processes the file as a stream, computing sum and count without buffering the full payload.

The design emphasizes deterministic behavior and low operational complexity: no external coordination state, no distributed fan-out, and no long-running services. It deliberately optimizes for low latency, low cost, and clear failure semantics.

### [02-GB-TB-PB-Scale](./phase1/02-GB-TB-PB-Scale/README.md)

![02-GB-TB-PB-Scale](./phase1/02-GB-TB-PB-Scale/architecture.png)

This project introduces the first compute paradigm shift: Node.js stops doing bulk data reduction directly and instead orchestrates Athena as the distributed scan engine. The architecture uses a trigger Lambda to start SQL execution and an EventBridge callback to process successful completion asynchronously.

This pattern sidesteps Lambda runtime ceilings and eliminates paid idle wait loops. It establishes the asynchronous orchestration model that later phases reuse for long-running and high-volume operations.

## Phase 2: Dynamic Single File Processing

### [01-Dynamic-Growth](./phase2/01-Dynamic-Growth/README.md)

![01-Dynamic-Growth](./phase2/01-Dynamic-Growth/architecture.png)

This project introduces persistent running state for dynamic files. Instead of recomputing averages from byte zero on every append, the processor reads only newly written ranges and updates cumulative counters in DynamoDB.

It is the minimal viable dynamic design and intentionally exposes concurrency risk, which is then solved by OCC and queue ordering in subsequent projects.

### [02-OCC-and-Retries](./phase2/02-OCC-and-Retries/README.md)

![02-OCC-and-Retries](./phase2/02-OCC-and-Retries/architecture.png)

This project hardens the dynamic state model with optimistic concurrency control. Each update validates a version token before commit, and retries if another invocation committed first.

It improves correctness but still spends compute budget on conflicts under high concurrency, motivating the FIFO-ordered queue architecture in the next step.

### [03-EventBridge-SQS-FIFO](./phase2/03-EventBridge-SQS-FIFO/README.md)

![03-EventBridge-SQS-FIFO](./phase2/03-EventBridge-SQS-FIFO/architecture.png)

This project moves concurrency control out of application retries and into the event pipeline itself. A lightweight dispatcher translates S3 events into FIFO messages grouped by file key, guaranteeing in-order processing for each dynamic file.

By serializing updates before execution, the processor becomes simpler and more predictable than OCC-heavy flows, especially under bursty append patterns.

### [04-DLQ-and-Redrive](./phase2/04-DLQ-and-Redrive/README.md)

![04-DLQ-and-Redrive](./phase2/04-DLQ-and-Redrive/architecture.png)

This project adds operational fault tolerance to FIFO-ordered processing. Repeatedly failing events are isolated in a FIFO dead-letter queue so healthy updates can continue, avoiding long-lived stalls in active message groups.

It also formalizes recovery through redrive policies and alerting, turning queue failure handling into an explicit architecture concern rather than an ad-hoc operational task.

## Phase 3: 1-to-N Static Files

### [01-Serverless-MapReduce](./phase3/01-Serverless-MapReduce/README.md)

![01-Serverless-MapReduce](./phase3/01-Serverless-MapReduce/architecture.png)

This project introduces explicit serverless MapReduce for multi-file static aggregation. Step Functions distributes mapper invocations, each producing partial sums and counts, then a reducer combines results into a global average.

A key design choice is externalizing map outputs to S3 manifests via ResultWriter rather than returning massive arrays through workflow payloads. That keeps orchestration stable at higher fan-out and preserves deterministic reducer input.

This architecture is powerful but not the final answer for petabyte-class cardinality, which is why later projects shift heavy aggregation to Athena and columnar storage.

### [02-Athena-Petabyte-Scale](./phase3/02-Athena-Petabyte-Scale/README.md)

![02-Athena-Petabyte-Scale](./phase3/02-Athena-Petabyte-Scale/architecture.png)

This project replaces explicit mapper orchestration with serverless SQL over a Glue-cataloged S3 dataset. Athena becomes the compute engine for global aggregation, eliminating the operational and financial complexity of managing very large fan-out trees.

The design treats metadata as a first-class concern: table definitions and storage layout determine query efficiency and correctness just as much as compute itself.

### [03-Event-Driven-Parquet](./phase3/03-Event-Driven-Parquet/README.md)

![03-Event-Driven-Parquet](./phase3/03-Event-Driven-Parquet/architecture.png)

This project introduces event-driven storage optimization by converting text uploads into Parquet before analytical queries. The transformation pipeline separates a raw landing zone from a processed query zone to enforce clean data-flow boundaries.

The architectural value is economic as much as technical: columnar formats reduce scanned bytes, so recurring Athena workloads become cheaper and faster over time.

### [04-Big-Data-Glue-ETL](./phase3/04-Big-Data-Glue-ETL/README.md)

![04-Big-Data-Glue-ETL](./phase3/04-Big-Data-Glue-ETL/architecture.png)

This project moves heavy conversion workloads from Lambda to AWS Glue Spark. An event-driven launcher keeps ingestion reactive while delegating large-file transformation to distributed workers designed for sustained ETL throughput.

It also formalizes processing assets and permissions: ETL scripts are versioned in a dedicated bucket, and job execution rights are explicitly constrained to the provisioned conversion job.

### [05-Athena-Partition-Projection](./phase3/05-Athena-Partition-Projection/README.md)

![05-Athena-Partition-Projection](./phase3/05-Athena-Partition-Projection/architecture.png)

This project optimizes Athena metadata performance by replacing explicit partition registration with partition projection rules. Instead of waiting on crawlers or partition DDL churn, Athena computes target S3 paths from query filters.

The design reduces both operational overhead and query-latency variability in high-scale analytical workloads, especially when partition cardinality grows rapidly.

### [06-Micro-Batching-Pipeline](./phase3/06-Micro-Batching-Pipeline/README.md)

![06-Micro-Batching-Pipeline](./phase3/06-Micro-Batching-Pipeline/architecture.png)

This project introduces ingestion backpressure for high-concurrency environments. Instead of triggering downstream workflows per object, events are buffered and batched in SQS, then emitted through EventBridge Pipes into Step Functions.

The result is smoother orchestration demand and lower throttling risk for ETL and analytics systems that are costly to overrun.

## Phase 4: Dynamic M-to-N Files

### [01-Decoupled-Delta-Aggregation](./phase4/01-Decoupled-Delta-Aggregation/README.md)

![01-Decoupled-Delta-Aggregation](./phase4/01-Decoupled-Delta-Aggregation/architecture.png)

This project solves the central scaling problem of dynamic multi-file aggregation: thousands of per-file updates cannot safely write the same global record directly. The design isolates per-file sequencing from global updates by introducing a second aggregation queue.

File processors compute only incremental deltas and publish compact messages. A dedicated aggregator consumes batches, applies optimistic concurrency control, and records idempotency markers transactionally so retries cannot inflate global metrics.

The architecture is deliberately decoupled to turn concurrency chaos into predictable throughput, while keeping mathematical correctness intact under retries and duplicate delivery.

## Phase 5: Adaptive Delta Routing

### [01-Adaptive-Delta-Routing](./phase5/01-Adaptive-Delta-Routing/README.md)

![01-Adaptive-Delta-Routing](./phase5/01-Adaptive-Delta-Routing/architecture.png)

This project is the final adaptive architecture: each append is classified by delta size and routed to the right compute lane. Small deltas stay in low-latency Lambda processing, while large deltas trigger distributed map/reduce orchestration.

The critical design principle is convergence. Regardless of lane, all computations emit normalized delta messages into one global aggregation sink with transactional idempotency controls.

That gives the system both elasticity and correctness: compute strategy adapts per event, but global mathematical state remains unified and resilient under retries.
