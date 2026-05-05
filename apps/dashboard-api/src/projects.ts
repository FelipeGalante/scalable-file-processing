import type { ProjectExecutionStage, ProjectInfo } from "./types.js";

function stage(id: string, label: string, processorFile: string, handlerName = "handler"): ProjectExecutionStage {
  return { id, label, processorFile, handlerName };
}

function singleExecution(stages: ProjectExecutionStage[]) {
  return {
    supported: true,
    mode: "single" as const,
    stages,
  };
}

function pipelineExecution(stages: ProjectExecutionStage[]) {
  return {
    supported: true,
    mode: "pipeline" as const,
    stages,
  };
}

function unsupportedExecution(reason: string) {
  return {
    supported: false,
    mode: "unsupported" as const,
    reason,
  };
}

const BASE_PROJECTS: ProjectInfo[] = [
  {
    id: "phase1-01-kilobyte-megabyte-scale",
    phase: "phase1",
    name: "01-Kilobyte-Megabyte-Scale",
    path: "phase1/01-Kilobyte-Megabyte-Scale",
    processorFile: "src/processor.ts",
    handlerName: "handler",
    bucketName: "kilobytemegabytescalestack-dataprocessingbucket",
    execution: singleExecution([
      stage("processor", "Processor", "src/processor.ts"),
    ]),
  },
  {
    id: "phase1-02-gb-tb-pb-scale",
    phase: "phase1",
    name: "02-GB-TB-PB-Scale",
    path: "phase1/02-GB-TB-PB-Scale",
    processorFile: "src/triggerQuery.ts",
    handlerName: "handler",
    execution: unsupportedExecution("This architecture requires Athena async query/result orchestration and is not runnable in direct execution mode."),
  },
  {
    id: "phase2-01-dynamic-growth",
    phase: "phase2",
    name: "01-Dynamic-Growth",
    path: "phase2/01-Dynamic-Growth",
    processorFile: "src/deltaProcessor.ts",
    handlerName: "handler",
    execution: singleExecution([
      stage("delta-processor", "Delta Processor", "src/deltaProcessor.ts"),
    ]),
  },
  {
    id: "phase2-02-occ-and-retries",
    phase: "phase2",
    name: "02-OCC-and-Retries",
    path: "phase2/02-OCC-and-Retries",
    processorFile: "src/deltaProcessor.ts",
    handlerName: "handler",
    execution: singleExecution([
      stage("delta-processor", "Delta Processor", "src/deltaProcessor.ts"),
    ]),
  },
  {
    id: "phase2-03-eventbridge-sqs-fifo",
    phase: "phase2",
    name: "03-EventBridge-SQS-FIFO",
    path: "phase2/03-EventBridge-SQS-FIFO",
    processorFile: "src/dispatcher.ts",
    handlerName: "handler",
    execution: pipelineExecution([
      stage("dispatcher", "Dispatcher", "src/dispatcher.ts"),
      stage("processor", "Processor", "src/processor.ts"),
    ]),
  },
  {
    id: "phase2-04-dlq-and-redrive",
    phase: "phase2",
    name: "04-DLQ-and-Redrive",
    path: "phase2/04-DLQ-and-Redrive",
    processorFile: "src/dispatcher.ts",
    handlerName: "handler",
    execution: pipelineExecution([
      stage("dispatcher", "Dispatcher", "src/dispatcher.ts"),
      stage("processor", "Processor", "src/processor.ts"),
    ]),
  },
  {
    id: "phase3-01-serverless-mapreduce",
    phase: "phase3",
    name: "01-Serverless-MapReduce",
    path: "phase3/01-Serverless-MapReduce",
    processorFile: "src/mapper.ts",
    handlerName: "handler",
    execution: pipelineExecution([
      stage("mapper", "Mapper", "src/mapper.ts"),
      stage("reducer", "Reducer", "src/reducer.ts"),
    ]),
  },
  {
    id: "phase3-02-athena-petabyte-scale",
    phase: "phase3",
    name: "02-Athena-Petabyte-Scale",
    path: "phase3/02-Athena-Petabyte-Scale",
    execution: unsupportedExecution("This project is an infrastructure/data-catalog pattern with no direct Lambda handler for local execution."),
  },
  {
    id: "phase3-03-event-driven-parquet",
    phase: "phase3",
    name: "03-Event-Driven-Parquet",
    path: "phase3/03-Event-Driven-Parquet",
    processorFile: "src/converter.ts",
    handlerName: "handler",
    execution: singleExecution([
      stage("converter", "Converter", "src/converter.ts"),
    ]),
  },
  {
    id: "phase3-04-big-data-glue-etl",
    phase: "phase3",
    name: "04-Big-Data-Glue-ETL",
    path: "phase3/04-Big-Data-Glue-ETL",
    processorFile: "src/glueLauncher.ts",
    handlerName: "handler",
    execution: unsupportedExecution("This architecture depends on AWS Glue job execution and is not runnable in direct execution mode."),
  },
  {
    id: "phase3-05-athena-partition-projection",
    phase: "phase3",
    name: "05-Athena-Partition-Projection",
    path: "phase3/05-Athena-Partition-Projection",
    execution: unsupportedExecution("This project defines Athena metadata projection and has no direct Lambda execution entrypoint."),
  },
  {
    id: "phase3-06-micro-batching-pipeline",
    phase: "phase3",
    name: "06-Micro-Batching-Pipeline",
    path: "phase3/06-Micro-Batching-Pipeline",
    execution: unsupportedExecution("This project is an infrastructure pipeline (EventBridge Pipes + Step Functions) without a direct local handler path."),
  },
  {
    id: "phase4-01-decoupled-delta-aggregation",
    phase: "phase4",
    name: "01-Decoupled-Delta-Aggregation",
    path: "phase4/01-Decoupled-Delta-Aggregation",
    processorFile: "src/dispatcher.ts",
    handlerName: "handler",
    execution: pipelineExecution([
      stage("dispatcher", "Dispatcher", "src/dispatcher.ts"),
      stage("file-processor", "File Processor", "src/fileProcessor.ts"),
      stage("global-aggregator", "Global Aggregator", "src/globalAggregator.ts"),
    ]),
  },
  {
    id: "phase5-01-adaptive-delta-routing",
    phase: "phase5",
    name: "01-Adaptive-Delta-Routing",
    path: "phase5/01-Adaptive-Delta-Routing",
    processorFile: "src/router.ts",
    handlerName: "handler",
    execution: pipelineExecution([
      stage("router", "Smart Router", "src/router.ts"),
      stage("fast-processor", "Fast Processor", "src/fastProcessor.ts"),
      stage("global-aggregator", "Global Aggregator", "src/globalAggregator.ts"),
    ]),
  },
];

export const PROJECTS: ProjectInfo[] = BASE_PROJECTS;
