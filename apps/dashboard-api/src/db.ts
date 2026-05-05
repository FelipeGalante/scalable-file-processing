import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "./config.js";

let dbInstance: DatabaseSync | null = null;

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS runs (
      run_id TEXT PRIMARY KEY,
      metrics_schema_version INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      passed_projects INTEGER NOT NULL,
      failed_projects INTEGER NOT NULL,
      artifact_path TEXT NOT NULL,
      ingested_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      project_path TEXT NOT NULL,
      started_at TEXT,
      ended_at TEXT,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      passed_tests INTEGER NOT NULL,
      failed_tests INTEGER NOT NULL,
      skipped_tests INTEGER NOT NULL,
      total_tests INTEGER NOT NULL,
      artifact_path TEXT,
      FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS localstack_ops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      op_name TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      status TEXT NOT NULL,
      FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_project_results_run ON project_results(run_id);
    CREATE INDEX IF NOT EXISTS idx_project_results_project ON project_results(project_id);
    CREATE INDEX IF NOT EXISTS idx_localstack_ops_run ON localstack_ops(run_id);
  `);
}

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true });
  dbInstance = new DatabaseSync(config.sqlitePath);
  migrate(dbInstance);
  return dbInstance;
}
