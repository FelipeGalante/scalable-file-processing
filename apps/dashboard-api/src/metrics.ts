import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db.js";
import { config } from "./config.js";
import type { RunMetricsV1 } from "./types.js";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function validateRunMetrics(input: unknown): RunMetricsV1 {
  assert(typeof input === "object" && input !== null, "Metrics payload must be an object.");
  const payload = input as Record<string, unknown>;
  assert(payload.metrics_schema_version === 1, "metrics_schema_version must be 1.");
  assert(typeof payload.run_id === "string" && payload.run_id.length > 0, "run_id is required.");
  assert(typeof payload.started_at === "string" && payload.started_at.length > 0, "started_at is required.");
  assert(typeof payload.ended_at === "string" && payload.ended_at.length > 0, "ended_at is required.");
  assert(payload.status === "passed" || payload.status === "failed", "status must be passed or failed.");
  assert(typeof payload.duration_ms === "number", "duration_ms is required.");
  assert(typeof payload.passed_projects === "number", "passed_projects is required.");
  assert(typeof payload.failed_projects === "number", "failed_projects is required.");
  assert(Array.isArray(payload.localstack_ops), "localstack_ops must be an array.");
  assert(Array.isArray(payload.projects), "projects must be an array.");

  for (const op of payload.localstack_ops as unknown[]) {
    const o = op as Record<string, unknown>;
    assert(typeof o.name === "string", "localstack op name is required.");
    assert(typeof o.duration_ms === "number", "localstack op duration_ms is required.");
    assert(typeof o.status === "string", "localstack op status is required.");
  }

  for (const project of payload.projects as unknown[]) {
    const p = project as Record<string, unknown>;
    assert(typeof p.project_id === "string" && p.project_id.length > 0, "project_id is required.");
    assert(typeof p.project_path === "string" && p.project_path.length > 0, "project_path is required.");
    assert(p.status === "passed" || p.status === "failed", "project status must be passed or failed.");
    assert(typeof p.duration_ms === "number", "project duration_ms is required.");
    assert(typeof p.test_counts === "object" && p.test_counts !== null, "project test_counts is required.");
    const c = p.test_counts as Record<string, unknown>;
    assert(typeof c.passed === "number", "test_counts.passed is required.");
    assert(typeof c.failed === "number", "test_counts.failed is required.");
    assert(typeof c.skipped === "number", "test_counts.skipped is required.");
    assert(typeof c.total === "number", "test_counts.total is required.");
  }

  return payload as unknown as RunMetricsV1;
}

export function ingestRunMetrics(metrics: RunMetricsV1, artifactPath: string) {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN TRANSACTION");
  try {
    db.prepare("DELETE FROM localstack_ops WHERE run_id = ?").run(metrics.run_id);
    db.prepare("DELETE FROM project_results WHERE run_id = ?").run(metrics.run_id);
    db.prepare("DELETE FROM runs WHERE run_id = ?").run(metrics.run_id);

    db.prepare(`
      INSERT INTO runs (
        run_id, metrics_schema_version, started_at, ended_at, status, duration_ms,
        passed_projects, failed_projects, artifact_path, ingested_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      metrics.run_id,
      metrics.metrics_schema_version,
      metrics.started_at,
      metrics.ended_at,
      metrics.status,
      metrics.duration_ms,
      metrics.passed_projects,
      metrics.failed_projects,
      artifactPath,
      now
    );

    for (const op of metrics.localstack_ops) {
      db.prepare(`
        INSERT INTO localstack_ops (run_id, op_name, duration_ms, status)
        VALUES (?, ?, ?, ?)
      `).run(metrics.run_id, op.name, op.duration_ms, op.status);
    }

    for (const project of metrics.projects) {
      db.prepare(`
        INSERT INTO project_results (
          run_id, project_id, project_path, started_at, ended_at, status, duration_ms,
          passed_tests, failed_tests, skipped_tests, total_tests, artifact_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        metrics.run_id,
        project.project_id,
        project.project_path,
        project.started_at || metrics.started_at,
        project.ended_at || project.timestamp || metrics.ended_at,
        project.status,
        project.duration_ms,
        project.test_counts.passed,
        project.test_counts.failed,
        project.test_counts.skipped,
        project.test_counts.total,
        project.artifact_path || project.raw_result_file || ""
      );
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function discoverRunArtifacts() {
  if (!fs.existsSync(config.metricsRoot)) return [];
  const dirs = fs.readdirSync(config.metricsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
  const artifacts: string[] = [];
  for (const dir of dirs) {
    const candidate = path.join(config.metricsRoot, dir.name, "run.metrics.json");
    if (fs.existsSync(candidate)) artifacts.push(candidate);
  }
  artifacts.sort();
  return artifacts;
}

export function ingestFromArtifactPath(artifactPath: string) {
  const content = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const metrics = validateRunMetrics(content);
  ingestRunMetrics(metrics, artifactPath);
  return metrics.run_id;
}

export function ingestAllDiscoveredArtifacts() {
  const artifacts = discoverRunArtifacts();
  const runIds: string[] = [];
  for (const artifact of artifacts) {
    runIds.push(ingestFromArtifactPath(artifact));
  }
  return runIds;
}

export function listRuns(limit = 50) {
  const db = getDb();
  return db
    .prepare(
      `SELECT run_id, started_at, ended_at, status, duration_ms, passed_projects, failed_projects, artifact_path, ingested_at
       FROM runs ORDER BY started_at DESC LIMIT ?`
    )
    .all(limit);
}

export function getRunDetail(runId: string) {
  const db = getDb();
  const run = db.prepare("SELECT * FROM runs WHERE run_id = ?").get(runId);
  if (!run) return null;
  const projectResults = db
    .prepare(
      `SELECT project_id, project_path, started_at, ended_at, status, duration_ms, passed_tests, failed_tests, skipped_tests, total_tests, artifact_path
       FROM project_results WHERE run_id = ? ORDER BY project_id ASC`
    )
    .all(runId);
  const localstackOps = db
    .prepare(`SELECT op_name, duration_ms, status FROM localstack_ops WHERE run_id = ? ORDER BY id ASC`)
    .all(runId);

  return { run, projectResults, localstackOps };
}

export function compareProjects(left: string, right: string, window = 20) {
  const db = getDb();
  const leftRows = db
    .prepare(
      `SELECT r.run_id, r.started_at, p.status, p.duration_ms, p.passed_tests, p.failed_tests, p.skipped_tests, p.total_tests
       FROM project_results p JOIN runs r ON p.run_id = r.run_id
       WHERE p.project_id = ? ORDER BY r.started_at DESC LIMIT ?`
    )
    .all(left, window);

  const rightRows = db
    .prepare(
      `SELECT r.run_id, r.started_at, p.status, p.duration_ms, p.passed_tests, p.failed_tests, p.skipped_tests, p.total_tests
       FROM project_results p JOIN runs r ON p.run_id = r.run_id
       WHERE p.project_id = ? ORDER BY r.started_at DESC LIMIT ?`
    )
    .all(right, window);

  return { left: leftRows, right: rightRows };
}
