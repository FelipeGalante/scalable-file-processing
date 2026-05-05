export interface ProjectInfo {
  id: string;
  path: string;
  phase: string;
  name: string;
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

export interface RunRecord {
  run_id: string;
  started_at: string;
  ended_at: string;
  status: "passed" | "failed";
  duration_ms: number;
  passed_projects: number;
  failed_projects: number;
  artifact_path: string;
  ingested_at: string;
}

export interface RunDetail {
  run: RunRecord;
  projectResults: Array<{
    project_id: string;
    project_path: string;
    status: "passed" | "failed";
    duration_ms: number;
    passed_tests: number;
    failed_tests: number;
    skipped_tests: number;
    total_tests: number;
  }>;
  localstackOps: Array<{
    op_name: string;
    duration_ms: number;
    status: string;
  }>;
}

export interface ProjectFileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children?: ProjectFileNode[];
}
