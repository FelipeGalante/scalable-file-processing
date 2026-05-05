export interface ProjectInfo {
  id: string;
  phase: string;
  name: string;
  path: string;
  processorFile?: string;
  handlerName?: string;
  bucketName?: string;
  execution: ProjectExecutionInfo;
}

export type ProjectExecutionMode = "single" | "pipeline" | "unsupported";

export interface ProjectExecutionStage {
  id: string;
  label: string;
  processorFile: string;
  handlerName: string;
}

export interface ProjectExecutionInfo {
  supported: boolean;
  mode: ProjectExecutionMode;
  reason?: string;
  stages?: ProjectExecutionStage[];
}


export interface ProjectMetrics {
  project_id: string;
  project_path: string;
  started_at?: string;
  ended_at?: string;
  timestamp?: string;
  status: "passed" | "failed";
  duration_ms: number;
  test_counts: {
    passed: number;
    failed: number;
    skipped: number;
    total: number;
  };
  artifact_path?: string;
  raw_result_file?: string;
}

export interface LocalstackOpMetrics {
  name: string;
  duration_ms: number;
  status: string;
}

export interface RunMetricsV1 {
  metrics_schema_version: 1;
  run_id: string;
  started_at: string;
  ended_at: string;
  status: "passed" | "failed";
  duration_ms: number;
  passed_projects: number;
  failed_projects: number;
  localstack_ops: LocalstackOpMetrics[];
  projects: ProjectMetrics[];
}
