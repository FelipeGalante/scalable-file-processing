import express from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { S3Client, PutObjectCommand, CreateBucketCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient, CreateTableCommand, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { SQSClient, CreateQueueCommand, GetQueueUrlCommand, ReceiveMessageCommand, type Message } from "@aws-sdk/client-sqs";
import { PROJECTS } from "./projects.js";
import {
  compareProjects,
  discoverRunArtifacts,
  getRunDetail,
  ingestAllDiscoveredArtifacts,
  ingestFromArtifactPath,
  listRuns,
  validateRunMetrics,
  ingestRunMetrics,
} from "./metrics.js";
import { config } from "./config.js";
import { getLocalstackHealth, runLocalstackAction } from "./localstack.js";

// Ensure upload directory exists
const uploadDir = path.join(config.repoRoot, ".artifacts", "uploads");
const fixtureDir = path.join(config.repoRoot, ".artifacts", "fixtures");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(fixtureDir)) fs.mkdirSync(fixtureDir, { recursive: true });

const EXCLUDED_DIRS = new Set(["node_modules", ".git", ".artifacts", "dist", "cdk.out", ".turbo"]);
const MAX_TREE_DEPTH = 6;
const MAX_TREE_NODES = 800;
const MAX_FILE_BYTES = 1024 * 1024;

interface ProjectFileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children?: ProjectFileNode[];
}

function isSafeProjectPath(projectRoot: string, candidatePath: string) {
  return candidatePath === projectRoot || candidatePath.startsWith(`${projectRoot}${path.sep}`);
}

function buildProjectFileTree(projectRoot: string): ProjectFileNode[] {
  const counter = { count: 0 };

  const walk = (relativePath: string, depth: number): ProjectFileNode[] => {
    if (depth > MAX_TREE_DEPTH || counter.count >= MAX_TREE_NODES) return [];
    const absolutePath = path.join(projectRoot, relativePath);
    const entries = fs.readdirSync(absolutePath, { withFileTypes: true });
    const sorted = entries.sort((left, right) => {
      if (left.isDirectory() && !right.isDirectory()) return -1;
      if (!left.isDirectory() && right.isDirectory()) return 1;
      return left.name.localeCompare(right.name);
    });

    const nodes: ProjectFileNode[] = [];
    for (const entry of sorted) {
      if (counter.count >= MAX_TREE_NODES) break;
      if (entry.name.startsWith(".") && entry.name !== ".env") continue;
      if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) continue;

      const childRelativePath = relativePath ? path.join(relativePath, entry.name) : entry.name;
      const normalized = childRelativePath.split(path.sep).join("/");
      counter.count += 1;

      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: normalized,
          type: "directory",
          children: walk(childRelativePath, depth + 1),
        });
      } else {
        nodes.push({
          name: entry.name,
          path: normalized,
          type: "file",
        });
      }
    }
    return nodes;
  };

  return walk("", 0);
}

const upload = multer({ dest: uploadDir });

const s3Client = new S3Client({
  endpoint: config.localAwsEndpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});

const ddbClient = new DynamoDBClient({
  endpoint: config.localAwsEndpoint,
  region: "us-east-1",
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});

const sqsClient = new SQSClient({
  endpoint: config.localAwsEndpoint,
  region: "us-east-1",
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});

const RUNNER_RESULT_START = "__HANDLER_RESULT_START__";
const RUNNER_RESULT_END = "__HANDLER_RESULT_END__";

type RunnerExecutionResult = {
  outputResult: unknown;
};

type StageRunnerParams = {
  response: express.Response;
  projectAbsPath: string;
  stageLabel: string;
  processorFile: string;
  handlerName: string;
  eventPayload: unknown;
  env: NodeJS.ProcessEnv;
};

async function ensureBucketExists(bucketName: string) {
  try {
    await s3Client.send(new CreateBucketCommand({ Bucket: bucketName }));
  } catch (_err) {
    // bucket may already exist
  }
}

async function ensureFileStateTable(tableName: string) {
  try {
    await ddbClient.send(
      new CreateTableCommand({
        TableName: tableName,
        AttributeDefinitions: [{ AttributeName: "fileKey", AttributeType: "S" }],
        KeySchema: [{ AttributeName: "fileKey", KeyType: "HASH" }],
        BillingMode: "PAY_PER_REQUEST",
      })
    );
  } catch (_err) {
    // table may already exist
  }
  await ddbClient.send(new DescribeTableCommand({ TableName: tableName }));
}

async function ensurePkSkStateTable(tableName: string) {
  try {
    await ddbClient.send(
      new CreateTableCommand({
        TableName: tableName,
        AttributeDefinitions: [
          { AttributeName: "pk", AttributeType: "S" },
          { AttributeName: "sk", AttributeType: "S" },
        ],
        KeySchema: [
          { AttributeName: "pk", KeyType: "HASH" },
          { AttributeName: "sk", KeyType: "RANGE" },
        ],
        BillingMode: "PAY_PER_REQUEST",
      })
    );
  } catch (_err) {
    // table may already exist
  }
  await ddbClient.send(new DescribeTableCommand({ TableName: tableName }));
}

async function ensureQueueUrl(queueName: string, fifo: boolean) {
  try {
    await sqsClient.send(
      new CreateQueueCommand({
        QueueName: queueName,
        Attributes: fifo
          ? {
              FifoQueue: "true",
              ContentBasedDeduplication: "true",
            }
          : undefined,
      })
    );
  } catch (_err) {
    // queue may already exist
  }

  const queue = await sqsClient.send(new GetQueueUrlCommand({ QueueName: queueName }));
  if (!queue.QueueUrl) {
    throw new Error(`Unable to resolve SQS queue URL for ${queueName}`);
  }
  return queue.QueueUrl;
}

function buildS3Event(bucket: string, key: string) {
  return {
    Records: [
      {
        s3: {
          bucket: { name: bucket },
          object: { key },
        },
      },
    ],
  };
}

function buildEventBridgeS3Event(bucket: string, key: string, fileSize: number) {
  return {
    version: "0",
    id: `execution-${Date.now()}`,
    source: "aws.s3",
    "detail-type": "Object Created",
    time: new Date().toISOString(),
    region: "us-east-1",
    resources: [],
    detail: {
      bucket: { name: bucket },
      object: { key, size: fileSize, etag: "execution-etag" },
    },
  };
}

function buildSqsEvent(messages: Message[]) {
  return {
    Records: messages.map((message, index) => ({
      messageId: message.MessageId || `message-${index + 1}`,
      receiptHandle: message.ReceiptHandle || `receipt-${index + 1}`,
      body: message.Body || "",
      attributes: message.Attributes || {},
      messageAttributes: message.MessageAttributes || {},
      md5OfBody: message.MD5OfBody || "",
      eventSource: "aws:sqs",
      eventSourceARN: "",
      awsRegion: "us-east-1",
    })),
  };
}

async function receiveOneMessage(queueUrl: string) {
  const response = await sqsClient.send(
    new ReceiveMessageCommand({
      QueueUrl: queueUrl,
      MaxNumberOfMessages: 1,
      WaitTimeSeconds: 1,
      MessageAttributeNames: ["All"],
      AttributeNames: ["All"],
    })
  );
  const message = response.Messages?.[0];
  if (!message) {
    throw new Error(`No message received from queue ${queueUrl}`);
  }
  return message;
}

function createRunnerEnv(extraEnv: NodeJS.ProcessEnv = {}) {
  return {
    ...process.env,
    LOCAL_AWS_ENDPOINT: config.localAwsEndpoint,
    AWS_REGION: "us-east-1",
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
    ...extraEnv,
  };
}

function parseRunnerChunk(params: {
  chunk: string;
  carry: string;
  setResult: (value: unknown) => void;
}) {
  const { chunk, setResult } = params;
  let buffer = params.carry + chunk;
  let output = "";

  while (buffer.length > 0) {
    const markerStart = buffer.indexOf(RUNNER_RESULT_START);
    if (markerStart === -1) {
      const flushLength = Math.max(0, buffer.length - RUNNER_RESULT_START.length + 1);
      output += buffer.slice(0, flushLength);
      buffer = buffer.slice(flushLength);
      break;
    }

    output += buffer.slice(0, markerStart);
    buffer = buffer.slice(markerStart);

    const markerEnd = buffer.indexOf(RUNNER_RESULT_END, RUNNER_RESULT_START.length);
    if (markerEnd === -1) {
      break;
    }

    const serialized = buffer.slice(RUNNER_RESULT_START.length, markerEnd);
    if (serialized.trim()) {
      try {
        setResult(JSON.parse(serialized));
      } catch (_err) {
        setResult(serialized);
      }
    }
    buffer = buffer.slice(markerEnd + RUNNER_RESULT_END.length);
  }

  return { output, carry: buffer };
}

async function runStageWithRunner({
  response,
  projectAbsPath,
  stageLabel,
  processorFile,
  handlerName,
  eventPayload,
  env,
}: StageRunnerParams): Promise<RunnerExecutionResult> {
  response.write(`\n--- STAGE START: ${stageLabel} ---\n`);

  const runnerPath = path.join(config.repoRoot, "scripts", "handler-runner.ts");
  const child = spawn(
    "npx",
    ["tsx", runnerPath, projectAbsPath, processorFile, handlerName, JSON.stringify(eventPayload)],
    {
      cwd: config.repoRoot,
      env,
    }
  );

  let outputResult: unknown = null;
  let carry = "";

  const completion = new Promise<number>((resolve, reject) => {
    child.stdout.on("data", (data) => {
      const parsed = parseRunnerChunk({
        chunk: data.toString(),
        carry,
        setResult: (value) => {
          outputResult = value;
        },
      });
      carry = parsed.carry;
      if (parsed.output) {
        response.write(parsed.output);
      }
    });

    child.stderr.on("data", (data) => {
      response.write(data.toString());
    });

    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });

  const code = await completion;
  if (carry.trim()) {
    response.write(carry);
  }
  response.write(`\n--- STAGE END: ${stageLabel} (exit ${code}) ---\n`);
  if (code !== 0) {
    throw new Error(`Stage "${stageLabel}" failed with exit code ${code}`);
  }

  return { outputResult };
}

export function createApp() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (_req.method === "OPTIONS") return res.status(204).end();
    next();
  });
  app.use(express.json({ limit: "10mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "dashboard-api",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/fixtures", (_req, res) => {
    if (!fs.existsSync(fixtureDir)) return res.json({ fixtures: [] });
    const files = fs.readdirSync(fixtureDir);
    res.json({ fixtures: files });
  });

  app.post("/api/fixtures/generate", async (req, res) => {
    const { name, count, unit } = req.body;
    if (!name || !count || !unit) {
      return res.status(400).json({ ok: false, error: "Missing name, count, or unit." });
    }
    const fixturePath = path.join(fixtureDir, name.endsWith(".txt") ? name : `${name}.txt`);
    const generatorScript = path.join(config.repoRoot, "scripts", "generate-fixture.ts");
    
    const child = spawn("npx", ["tsx", generatorScript, fixturePath, String(count), unit], {
      cwd: config.repoRoot,
      env: process.env,
    });

    let output = "";
    child.stdout.on("data", (data) => output += data.toString());
    child.stderr.on("data", (data) => output += data.toString());

    child.on("close", (code) => {
      if (code === 0) {
        res.json({ ok: true, path: fixturePath });
      } else {
        res.status(500).json({ ok: false, error: output });
      }
    });
  });

  app.post("/api/fixtures/upload", upload.single("file"), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "Missing upload file." });
    }

    const originalName = path.basename(req.file.originalname || "");
    const fixtureName = originalName.endsWith(".txt") ? originalName : `${originalName}.txt`;
    const fixturePath = path.join(fixtureDir, fixtureName);

    try {
      fs.copyFileSync(req.file.path, fixturePath);
      fs.unlinkSync(req.file.path);
      res.json({ ok: true, fixture: fixtureName, path: fixturePath });
    } catch (error) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/api/projects", (_req, res) => {
    res.json({ projects: PROJECTS });
  });

  app.get("/api/projects/:projectId/source", (req, res) => {
    const project = PROJECTS.find((p) => p.id === req.params.projectId);
    if (!project || !project.processorFile) {
      return res.status(404).json({ ok: false, error: "Project or processor file not found." });
    }
    const sourcePath = path.join(config.repoRoot, project.path, project.processorFile);
    try {
      const content = fs.readFileSync(sourcePath, "utf8");
      res.json({ ok: true, content });
    } catch (err) {
      res.status(500).json({ ok: false, error: "Could not read source file." });
    }
  });

  app.get("/api/projects/:projectId/files", (req, res) => {
    const project = PROJECTS.find((p) => p.id === req.params.projectId);
    if (!project) {
      return res.status(404).json({ ok: false, error: "Project not found." });
    }

    const projectRoot = path.resolve(config.repoRoot, project.path);
    if (!fs.existsSync(projectRoot)) {
      return res.status(404).json({ ok: false, error: "Project path does not exist." });
    }

    try {
      const files = buildProjectFileTree(projectRoot);
      res.json({ ok: true, files });
    } catch (err) {
      res.status(500).json({ ok: false, error: "Could not enumerate project files." });
    }
  });

  app.get("/api/projects/:projectId/file", (req, res) => {
    const project = PROJECTS.find((p) => p.id === req.params.projectId);
    if (!project) {
      return res.status(404).json({ ok: false, error: "Project not found." });
    }

    const requestedPath = typeof req.query.path === "string" ? req.query.path : "";
    if (!requestedPath) {
      return res.status(400).json({ ok: false, error: "path query parameter is required." });
    }

    const projectRoot = path.resolve(config.repoRoot, project.path);
    const absolutePath = path.resolve(projectRoot, requestedPath);
    if (!isSafeProjectPath(projectRoot, absolutePath)) {
      return res.status(400).json({ ok: false, error: "Invalid file path." });
    }

    if (!fs.existsSync(absolutePath) || fs.statSync(absolutePath).isDirectory()) {
      return res.status(404).json({ ok: false, error: "File not found." });
    }

    const fileSize = fs.statSync(absolutePath).size;
    if (fileSize > MAX_FILE_BYTES) {
      return res.status(413).json({ ok: false, error: "File is too large to display." });
    }

    try {
      const buffer = fs.readFileSync(absolutePath);
      if (buffer.includes(0)) {
        return res.status(415).json({ ok: false, error: "Binary files are not supported in inspector." });
      }
      res.json({ ok: true, content: buffer.toString("utf8") });
    } catch (err) {
      res.status(500).json({ ok: false, error: "Could not read project file." });
    }
  });

  app.get("/api/localstack/health", async (_req, res) => {
    try {
      const health = await getLocalstackHealth();
      res.json({ ok: true, endpoint: config.localAwsEndpoint, health });
    } catch (error) {
      res.status(502).json({
        ok: false,
        endpoint: config.localAwsEndpoint,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/api/localstack/:action", async (req, res) => {
    const action = req.params.action as "start" | "stop" | "wait" | "seed" | "reset";
    if (!["start", "stop", "wait", "seed", "reset"].includes(action)) {
      return res.status(400).json({ ok: false, error: "Unsupported localstack action." });
    }
    if (action === "reset" && req.body?.confirmText !== "RESET") {
      return res.status(400).json({ ok: false, error: "Reset requires confirmText='RESET'." });
    }
    const result = await runLocalstackAction(action);
    res.status(result.ok ? 200 : 500).json(result);
  });

  app.post("/api/integration/run", async (req, res) => {
    const requestedFixtureName =
      typeof req.body?.fixtureName === "string" ? req.body.fixtureName.trim() : "";

    let fixturePath: string | undefined;
    if (requestedFixtureName) {
      const safeFixtureName = path.basename(requestedFixtureName);
      if (safeFixtureName !== requestedFixtureName) {
        return res.status(400).json({ ok: false, error: "Invalid fixture name." });
      }
      fixturePath = path.join(fixtureDir, safeFixtureName);
      if (!fs.existsSync(fixturePath)) {
        return res.status(400).json({ ok: false, error: "Fixture file not found." });
      }
    }

    const scriptPath = path.join(config.repoRoot, "scripts", "test-integration-all.sh");
    const env = {
      ...process.env,
      INTEGRATION_KEEP_LOCALSTACK_RUNNING: "1",
      ...(fixturePath ? { INTEGRATION_FIXTURE_OVERRIDE_PATH: fixturePath } : {}),
    };

    try {
      const output = await new Promise<{ exitCode: number; output: string }>((resolve, reject) => {
        const child = spawn("bash", [scriptPath], {
          cwd: config.repoRoot,
          env,
          stdio: ["ignore", "pipe", "pipe"],
        });

        let commandOutput = "";
        child.stdout.on("data", (chunk) => {
          commandOutput += chunk.toString();
        });
        child.stderr.on("data", (chunk) => {
          commandOutput += chunk.toString();
        });
        child.on("error", reject);
        child.on("close", (code) => {
          resolve({
            exitCode: code ?? 1,
            output: commandOutput,
          });
        });
      });

      let ingested = 0;
      let runIds: string[] = [];
      const warnings: string[] = [];
      const artifacts = discoverRunArtifacts();
      for (const artifact of artifacts) {
        try {
          runIds.push(ingestFromArtifactPath(artifact));
        } catch (error) {
          warnings.push(`${artifact}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      ingested = runIds.length;

      res.json({
        ok: output.exitCode === 0,
        suite: {
          exitCode: output.exitCode,
          success: output.exitCode === 0,
        },
        fixtureName: requestedFixtureName || null,
        output: output.output,
        ingestion: {
          ok: true,
          ingested,
          runIds,
          skipped: warnings.length,
          ...(warnings.length ? { warnings } : {}),
        },
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/api/execute/:projectId", upload.single("file"), async (req, res) => {
    const { projectId } = req.params;
    const { fixtureName } = req.body;
    const project = PROJECTS.find((p) => p.id === projectId);

    if (!project) {
      return res.status(404).json({ ok: false, error: "Project not found." });
    }

    if (!project.execution.supported) {
      return res.status(400).json({
        ok: false,
        error: project.execution.reason || "Project is not configured for direct execution.",
      });
    }

    let filePath: string;
    let fileName: string;

    if (req.file) {
      filePath = req.file.path;
      fileName = req.file.originalname;
    } else if (fixtureName) {
      filePath = path.join(fixtureDir, fixtureName);
      fileName = fixtureName;
      if (!fs.existsSync(filePath)) {
        return res.status(400).json({ ok: false, error: "Fixture file not found." });
      }
    } else {
      return res.status(400).json({ ok: false, error: "No file uploaded or fixture selected." });
    }

    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Transfer-Encoding", "chunked");

    try {
      const bucket = project.bucketName || "execution-temp-bucket";
      const key = `uploads/${fileName}`;

      await ensureBucketExists(bucket);

      const fileContent = fs.readFileSync(filePath);
      const fileSize = fileContent.byteLength;
      await s3Client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: fileContent,
      }));

      const projectAbsPath = path.join(config.repoRoot, project.path);

      const stages = project.execution.stages || [];
      if (!stages.length) {
        throw new Error("No execution stages configured for this project.");
      }

      res.write("Starting execution...\n");

      if (project.id === "phase1-01-kilobyte-megabyte-scale") {
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: buildS3Event(bucket, key),
          env: createRunnerEnv(),
        });
      } else if (project.id === "phase2-01-dynamic-growth" || project.id === "phase2-02-occ-and-retries") {
        const stateTableName = `${project.id}-state-table`;
        await ensureFileStateTable(stateTableName);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: buildS3Event(bucket, key),
          env: createRunnerEnv({ STATE_TABLE_NAME: stateTableName }),
        });
      } else if (project.id === "phase3-03-event-driven-parquet") {
        const processedBucket = `${project.id}-processed-bucket`;
        await ensureBucketExists(processedBucket);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: buildS3Event(bucket, key),
          env: createRunnerEnv({ PROCESSED_BUCKET_NAME: processedBucket }),
        });
      } else if (project.id === "phase2-03-eventbridge-sqs-fifo" || project.id === "phase2-04-dlq-and-redrive") {
        const stateTableName = `${project.id}-state-table`;
        const fifoQueueUrl = await ensureQueueUrl(`${project.id}-file-update.fifo`, true);
        await ensureFileStateTable(stateTableName);

        const eventBridgePayload = buildEventBridgeS3Event(bucket, key, fileSize);

        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: eventBridgePayload,
          env: createRunnerEnv({ FIFO_QUEUE_URL: fifoQueueUrl }),
        });

        const fifoMessage = await receiveOneMessage(fifoQueueUrl);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[1].label,
          processorFile: stages[1].processorFile,
          handlerName: stages[1].handlerName,
          eventPayload: buildSqsEvent([fifoMessage]),
          env: createRunnerEnv({ STATE_TABLE_NAME: stateTableName }),
        });
      } else if (project.id === "phase3-01-serverless-mapreduce") {
        const mapArtifactsBucket = `${project.id}-artifacts-bucket`;
        await ensureBucketExists(mapArtifactsBucket);

        const mapperResult = await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: {
            Items: [{ Key: key, ETag: "execution-etag", Size: fileSize }],
          },
          env: createRunnerEnv({ DATA_BUCKET_NAME: bucket }),
        });

        const manifestKey = `map-results/execution-${Date.now()}.json`;
        const manifestBody = JSON.stringify([{ Output: JSON.stringify(mapperResult.outputResult || {}) }], null, 2);
        await s3Client.send(
          new PutObjectCommand({
            Bucket: mapArtifactsBucket,
            Key: manifestKey,
            Body: manifestBody,
            ContentType: "application/json",
          })
        );

        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[1].label,
          processorFile: stages[1].processorFile,
          handlerName: stages[1].handlerName,
          eventPayload: {
            ResultWriterDetails: {
              Bucket: mapArtifactsBucket,
              Key: manifestKey,
            },
          },
          env: createRunnerEnv(),
        });
      } else if (project.id === "phase4-01-decoupled-delta-aggregation") {
        const stateTableName = `${project.id}-state-table`;
        const fileQueueUrl = await ensureQueueUrl(`${project.id}-file-update.fifo`, true);
        const globalQueueUrl = await ensureQueueUrl(`${project.id}-global-delta`, false);
        await ensurePkSkStateTable(stateTableName);

        const eventBridgePayload = buildEventBridgeS3Event(bucket, key, fileSize);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: eventBridgePayload,
          env: createRunnerEnv({ FIFO_QUEUE_URL: fileQueueUrl }),
        });

        const fileStageMessage = await receiveOneMessage(fileQueueUrl);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[1].label,
          processorFile: stages[1].processorFile,
          handlerName: stages[1].handlerName,
          eventPayload: buildSqsEvent([fileStageMessage]),
          env: createRunnerEnv({
            STATE_TABLE_NAME: stateTableName,
            GLOBAL_DELTA_QUEUE_URL: globalQueueUrl,
          }),
        });

        const globalStageMessage = await receiveOneMessage(globalQueueUrl);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[2].label,
          processorFile: stages[2].processorFile,
          handlerName: stages[2].handlerName,
          eventPayload: buildSqsEvent([globalStageMessage]),
          env: createRunnerEnv({ STATE_TABLE_NAME: stateTableName }),
        });
      } else if (project.id === "phase5-01-adaptive-delta-routing") {
        const stateTableName = `${project.id}-state-table`;
        const fastLaneQueueUrl = await ensureQueueUrl(`${project.id}-fast-lane.fifo`, true);
        const globalQueueUrl = await ensureQueueUrl(`${project.id}-global-delta`, false);
        await ensurePkSkStateTable(stateTableName);

        const eventBridgePayload = buildEventBridgeS3Event(bucket, key, fileSize);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[0].label,
          processorFile: stages[0].processorFile,
          handlerName: stages[0].handlerName,
          eventPayload: eventBridgePayload,
          env: createRunnerEnv({
            STATE_TABLE_NAME: stateTableName,
            FAST_LANE_QUEUE_URL: fastLaneQueueUrl,
            HEAVY_LANE_SFN_ARN: "arn:aws:states:us-east-1:000000000000:stateMachine:placeholder",
          }),
        });

        const fastLaneMessage = await receiveOneMessage(fastLaneQueueUrl);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[1].label,
          processorFile: stages[1].processorFile,
          handlerName: stages[1].handlerName,
          eventPayload: buildSqsEvent([fastLaneMessage]),
          env: createRunnerEnv({
            GLOBAL_DELTA_QUEUE_URL: globalQueueUrl,
          }),
        });

        const globalMessage = await receiveOneMessage(globalQueueUrl);
        await runStageWithRunner({
          response: res,
          projectAbsPath,
          stageLabel: stages[2].label,
          processorFile: stages[2].processorFile,
          handlerName: stages[2].handlerName,
          eventPayload: buildSqsEvent([globalMessage]),
          env: createRunnerEnv({ STATE_TABLE_NAME: stateTableName }),
        });
      } else {
        throw new Error(project.execution.reason || "Project is not configured for direct execution.");
      }

      res.write("\n--- EXECUTION COMPLETE ---\n");
      res.end();

    } catch (error) {
      console.error("Execution error:", error);
      res.write(`\nERROR: ${error instanceof Error ? error.message : String(error)}\n`);
      res.end();
    } finally {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    }
  });

  app.post("/api/ingest/discover", (_req, res) => {
    try {
      const runIds = ingestAllDiscoveredArtifacts();
      res.json({ ok: true, ingested: runIds.length, runIds });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/ingest/file", (req, res) => {
    const artifactPath = req.body?.artifactPath;
    if (typeof artifactPath !== "string" || artifactPath.length === 0) {
      return res.status(400).json({ ok: false, error: "artifactPath is required." });
    }
    try {
      const runId = ingestFromArtifactPath(artifactPath);
      res.json({ ok: true, runId });
    } catch (error) {
      res.status(400).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/ingest/payload", (req, res) => {
    try {
      const metrics = validateRunMetrics(req.body);
      ingestRunMetrics(metrics, "inline-payload");
      res.json({ ok: true, runId: metrics.run_id });
    } catch (error) {
      res.status(400).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/runs", (req, res) => {
    const limit = Number(req.query.limit || 50);
    res.json({ runs: listRuns(Number.isFinite(limit) ? limit : 50) });
  });

  app.get("/api/runs/:runId", (req, res) => {
    const detail = getRunDetail(req.params.runId);
    if (!detail) return res.status(404).json({ ok: false, error: "Run not found." });
    res.json(detail);
  });

  app.get("/api/compare", (req, res) => {
    const left = String(req.query.left || "");
    const right = String(req.query.right || "");
    const window = Number(req.query.window || 20);
    if (!left || !right) {
      return res.status(400).json({ ok: false, error: "left and right are required." });
    }
    const data = compareProjects(left, right, Number.isFinite(window) ? window : 20);
    res.json({
      leftProject: PROJECTS.find((p) => p.id === left) ?? { id: left, name: left },
      rightProject: PROJECTS.find((p) => p.id === right) ?? { id: right, name: right },
      window: Number.isFinite(window) ? window : 20,
      ...data,
    });
  });

  return app;
}
