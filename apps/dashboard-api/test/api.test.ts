import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("dashboard-api", () => {
  const app = createApp();

  it("returns API health", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });

  it("returns all projects", async () => {
    const response = await request(app).get("/api/projects");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.projects)).toBe(true);
    expect(response.body.projects.length).toBe(14);
    expect(response.body.projects.every((project: any) => project.execution)).toBe(true);
    expect(response.body.projects.some((project: any) => project.execution.mode === "pipeline")).toBe(true);
    expect(response.body.projects.some((project: any) => project.execution.mode === "unsupported")).toBe(true);
  });

  it("returns project file tree for inspector", async () => {
    const response = await request(app).get("/api/projects/phase1-01-kilobyte-megabyte-scale/files");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(Array.isArray(response.body.files)).toBe(true);
  });

  it("rejects project file traversal path", async () => {
    const response = await request(app).get(
      "/api/projects/phase1-01-kilobyte-megabyte-scale/file?path=../../../../etc/passwd"
    );
    expect(response.status).toBe(400);
    expect(response.body.ok).toBe(false);
  });

  it("rejects invalid payload ingestion", async () => {
    const response = await request(app).post("/api/ingest/payload").send({ bad: true });
    expect(response.status).toBe(400);
    expect(response.body.ok).toBe(false);
  });

  it("rejects compare request without left and right", async () => {
    const response = await request(app).get("/api/compare");
    expect(response.status).toBe(400);
    expect(response.body.ok).toBe(false);
  });

  it("rejects unsupported direct execution projects with deterministic reason", async () => {
    const response = await request(app).post("/api/execute/phase3-02-athena-petabyte-scale").send({
      fixtureName: "test-fixture-100kb.txt",
    });
    expect(response.status).toBe(400);
    expect(response.body.ok).toBe(false);
    expect(response.body.error).toContain("no direct Lambda handler");
  });

  it("rejects integration runs with unknown fixture override", async () => {
    const response = await request(app).post("/api/integration/run").send({
      fixtureName: "fixture-that-does-not-exist.txt",
    });
    expect(response.status).toBe(400);
    expect(response.body.ok).toBe(false);
    expect(response.body.error).toContain("Fixture file not found");
  });
});
