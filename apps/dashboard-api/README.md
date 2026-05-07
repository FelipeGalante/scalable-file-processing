# Dashboard API

The dashboard API is the backend for the operations dashboard. It serves project/run data, manages fixture workflows, proxies LocalStack controls, executes projects, and orchestrates integration-suite runs with metrics ingestion.

## What It Does
- Reads run artifacts from `.artifacts/metrics/runs`
- Stores parsed run data in `.artifacts/metrics/dashboard.sqlite`
- Exposes monitoring and compare data for dashboard tabs
- Serves project source, project file trees, and file contents
- Supports fixture listing, generation, and upload
- Proxies LocalStack lifecycle actions (`start`, `stop`, `wait`, `seed`, `reset`)
- Runs integration suite and returns suite output plus ingestion summary
- Streams project execution output for the Execution tab

## Running It
From the repository root:

```bash
npm install
npm --prefix apps/dashboard-api install
npm run dashboard:api
```

Or start only the API:

```bash
npm --prefix apps/dashboard-api run dev
```

Defaults:
- Host: `127.0.0.1`
- Port: `7071`
- Base URL: `http://127.0.0.1:7071`

## Configuration
- `DASHBOARD_API_PORT`: API port (default `7071`)
- `LOCAL_AWS_ENDPOINT`: LocalStack endpoint (default `http://localhost:4566`)

## Data Locations
- `.artifacts/metrics/dashboard.sqlite`
- `.artifacts/metrics/runs/`
- `.artifacts/uploads/`
- `.artifacts/fixtures/`

## API Routes
| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health check |
| GET | `/api/localstack/health` | LocalStack health snapshot |
| POST | `/api/localstack/:action` | Run LocalStack action: `start`, `stop`, `wait`, `seed`, `reset` |
| GET | `/api/projects` | List dashboard projects |
| GET | `/api/projects/:projectId/source` | Return primary source file for a project |
| GET | `/api/projects/:projectId/files` | Return file-tree metadata for a project |
| GET | `/api/projects/:projectId/file?path=<relativePath>` | Return one project file's content |
| GET | `/api/fixtures` | List available fixture files |
| POST | `/api/fixtures/generate` | Generate fixture file from `name`, `count`, `unit` |
| POST | `/api/fixtures/upload` | Upload fixture file (`multipart/form-data`, field `file`) |
| POST | `/api/execute/:projectId` | Execute project with uploaded file or selected fixture |
| POST | `/api/integration/run` | Run integration suite (optional `fixtureName`), return output + ingestion summary |
| POST | `/api/ingest/discover` | Discover and ingest run artifacts |
| POST | `/api/ingest/file` | Ingest one artifact path |
| POST | `/api/ingest/payload` | Ingest one inline metrics payload |
| GET | `/api/runs` | List run summaries (`limit` query optional) |
| GET | `/api/runs/:runId` | Return one run detail |
| GET | `/api/compare` | Compare two projects (`left`, `right`, `window`) |

## Behavior Notes
- `POST /api/localstack/reset` requires request body `confirmText: "RESET"`.
- `POST /api/execute/:projectId` supports either:
  - uploaded file (`multipart/form-data`), or
  - existing fixture selection (`fixtureName`).
- `POST /api/integration/run` returns:
  - suite exit status,
  - command output,
  - ingestion result with `ingested`, `runIds`, and optional warnings.
- Ingestion is idempotent by `run_id`; existing rows are replaced for the same run ID.

## Useful Commands
- `npm --prefix apps/dashboard-api run build`
- `npm --prefix apps/dashboard-api run start`
- `npm --prefix apps/dashboard-api run ingest`
- `npm --prefix apps/dashboard-api run test`
