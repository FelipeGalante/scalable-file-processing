import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../../..");

export const config = {
  repoRoot,
  host: "127.0.0.1",
  port: Number(process.env.DASHBOARD_API_PORT || 7071),
  localAwsEndpoint: process.env.LOCAL_AWS_ENDPOINT || "http://localhost:4566",
  metricsRoot: path.join(repoRoot, ".artifacts", "metrics", "runs"),
  sqlitePath: path.join(repoRoot, ".artifacts", "metrics", "dashboard.sqlite"),
};
