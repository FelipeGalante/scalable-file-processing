# Phase 3: 1-to-N Static Files

## Requirements and Constraints
- Compute a global average across one to many immutable files.
- Scale from low-volume fan-out to high-cardinality, petabyte-class workloads.
- Control cost and throttling as ingestion and orchestration rates increase.

## Evolution Story
Phase 3 transitions from explicit serverless MapReduce to managed query engines and data-format optimization. It then hardens ingestion concurrency with partition projection and micro-batching so query and ETL layers remain stable under spikes.

## Projects
### 1. [01-Serverless-MapReduce](./01-Serverless-MapReduce/README.md)
![01-Serverless-MapReduce](./01-Serverless-MapReduce/architecture.png)

This project introduces explicit serverless MapReduce for multi-file static aggregation. Step Functions distributes mapper invocations, each producing partial sums and counts, then a reducer combines results into a global average.

A key design choice is externalizing map outputs to S3 manifests via ResultWriter rather than returning massive arrays through workflow payloads. That keeps orchestration stable at higher fan-out and preserves deterministic reducer input.

This architecture is powerful but not the final answer for petabyte-class cardinality, which is why later projects shift heavy aggregation to Athena and columnar storage.

### 2. [02-Athena-Petabyte-Scale](./02-Athena-Petabyte-Scale/README.md)
![02-Athena-Petabyte-Scale](./02-Athena-Petabyte-Scale/architecture.png)

This project replaces explicit mapper orchestration with serverless SQL over a Glue-cataloged S3 dataset. Athena becomes the compute engine for global aggregation, eliminating the operational and financial complexity of managing very large fan-out trees.

The design treats metadata as a first-class concern: table definitions and storage layout determine query efficiency and correctness just as much as compute itself.

### 3. [03-Event-Driven-Parquet](./03-Event-Driven-Parquet/README.md)
![03-Event-Driven-Parquet](./03-Event-Driven-Parquet/architecture.png)

This project introduces event-driven storage optimization by converting text uploads into Parquet before analytical queries. The transformation pipeline separates a raw landing zone from a processed query zone to enforce clean data-flow boundaries.

The architectural value is economic as much as technical: columnar formats reduce scanned bytes, so recurring Athena workloads become cheaper and faster over time.

### 4. [04-Big-Data-Glue-ETL](./04-Big-Data-Glue-ETL/README.md)
![04-Big-Data-Glue-ETL](./04-Big-Data-Glue-ETL/architecture.png)

This project moves heavy conversion workloads from Lambda to AWS Glue Spark. An event-driven launcher keeps ingestion reactive while delegating large-file transformation to distributed workers designed for sustained ETL throughput.

It also formalizes processing assets and permissions: ETL scripts are versioned in a dedicated bucket, and job execution rights are explicitly constrained to the provisioned conversion job.

### 5. [05-Athena-Partition-Projection](./05-Athena-Partition-Projection/README.md)
![05-Athena-Partition-Projection](./05-Athena-Partition-Projection/architecture.png)

This project optimizes Athena metadata performance by replacing explicit partition registration with partition projection rules. Instead of waiting on crawlers or partition DDL churn, Athena computes target S3 paths from query filters.

The design reduces both operational overhead and query-latency variability in high-scale analytical workloads, especially when partition cardinality grows rapidly.

### 6. [06-Micro-Batching-Pipeline](./06-Micro-Batching-Pipeline/README.md)
![06-Micro-Batching-Pipeline](./06-Micro-Batching-Pipeline/architecture.png)

This project introduces ingestion backpressure for high-concurrency environments. Instead of triggering downstream workflows per object, events are buffered and batched in SQS, then emitted through EventBridge Pipes into Step Functions.

The result is smoother orchestration demand and lower throttling risk for ETL and analytics systems that are costly to overrun.
