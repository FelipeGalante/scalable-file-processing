import { spawn } from "node:child_process";
import path from "node:path";
import { config } from "./config.js";

type LocalstackAction = "start" | "stop" | "wait" | "seed" | "reset";

const scriptMap: Record<LocalstackAction, string> = {
  start: "localstack-start.sh",
  stop: "localstack-stop.sh",
  wait: "localstack-wait.sh",
  seed: "seed-localstack-s3.sh",
  reset: "localstack-reset.sh",
};

export async function getLocalstackHealth() {
  const response = await fetch(`${config.localAwsEndpoint}/_localstack/health`);
  if (!response.ok) {
    throw new Error(`Health endpoint returned ${response.status}`);
  }
  return response.json();
}

export function runLocalstackAction(action: LocalstackAction): Promise<{ ok: boolean; action: string; exitCode: number; output: string }> {
  const scriptName = scriptMap[action];
  const scriptPath = path.join(config.repoRoot, "scripts", scriptName);
  return new Promise((resolve) => {
    const child = spawn("bash", [scriptPath], {
      cwd: config.repoRoot,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });
    child.on("close", (code) => {
      resolve({
        ok: code === 0,
        action,
        exitCode: code ?? 1,
        output,
      });
    });
  });
}
