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
});
