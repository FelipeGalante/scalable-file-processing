import type { ProjectFileNode, ProjectInfo } from "./types";

const API_BASE = import.meta.env.VITE_DASHBOARD_API_BASE || "http://127.0.0.1:7071";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json() as Promise<T>;
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  health: () => getJson<{ ok: boolean; service: string; timestamp: string }>("/api/health"),
  localstackHealth: () =>
    getJson<{ ok: boolean; endpoint: string; health?: Record<string, unknown>; error?: string }>("/api/localstack/health"),
  projects: () => getJson<{ projects: ProjectInfo[] }>("/api/projects"),
  runs: (limit = 20) => getJson<{ runs: unknown[] }>(`/api/runs?limit=${limit}`),
  runDetail: (runId: string) => getJson(`/api/runs/${encodeURIComponent(runId)}`),
  compare: (left: string, right: string, window = 20) =>
    getJson<{
      left: Array<{
        run_id: string;
        started_at: string;
        status: "passed" | "failed";
        duration_ms: number;
        passed_tests: number;
        failed_tests: number;
        skipped_tests: number;
        total_tests: number;
      }>;
      right: Array<{
        run_id: string;
        started_at: string;
        status: "passed" | "failed";
        duration_ms: number;
        passed_tests: number;
        failed_tests: number;
        skipped_tests: number;
        total_tests: number;
      }>;
    }>(`/api/compare?left=${encodeURIComponent(left)}&right=${encodeURIComponent(right)}&window=${window}`),
  ingestDiscover: () => postJson<{ ok: boolean; ingested: number; runIds: string[] }>("/api/ingest/discover"),
  runIntegrationSuite: (fixtureName?: string) =>
    postJson<{
      ok: boolean;
      suite: { exitCode: number; success: boolean };
      fixtureName: string | null;
      output: string;
      ingestion: { ok: boolean; ingested: number; runIds: string[]; skipped?: number; warnings?: string[]; error?: string };
    }>("/api/integration/run", fixtureName ? { fixtureName } : {}),
  localstackAction: (action: "start" | "stop" | "wait" | "seed" | "reset", confirmText?: string) =>
    postJson<{ ok: boolean; output: string }>(`/api/localstack/${action}`, confirmText ? { confirmText } : undefined),
  getFixtures: () => getJson<{ fixtures: string[] }>("/api/fixtures"),
  generateFixture: (name: string, count: number, unit: string) =>
    postJson<{ ok: boolean; path: string }>("/api/fixtures/generate", { name, count, unit }),
  uploadFixture: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${API_BASE}/api/fixtures/upload`, {
      method: "POST",
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error((data as { error?: string }).error || `Request failed (${response.status})`);
    }
    return data as { ok: boolean; fixture: string; path: string };
  },
  getProjectSource: (projectId: string) =>
    getJson<{ ok: boolean; content: string }>(`/api/projects/${encodeURIComponent(projectId)}/source`),
  getProjectFiles: (projectId: string) =>
    getJson<{ ok: boolean; files: ProjectFileNode[] }>(`/api/projects/${encodeURIComponent(projectId)}/files`),
  getProjectFile: (projectId: string, relativePath: string) =>
    getJson<{ ok: boolean; content: string }>(
      `/api/projects/${encodeURIComponent(projectId)}/file?path=${encodeURIComponent(relativePath)}`
    ),
  execute: (projectId: string, file: File | null, fixtureName?: string) => {
    const formData = new FormData();
    if (file) formData.append("file", file);
    if (fixtureName) formData.append("fixtureName", fixtureName);

    return fetch(`${API_BASE}/api/execute/${encodeURIComponent(projectId)}`, {
      method: "POST",
      body: file ? formData : JSON.stringify({ fixtureName }),
      headers: file ? {} : { "content-type": "application/json" },
    });
  },
};
