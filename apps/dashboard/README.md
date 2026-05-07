# Dashboard Web App

The dashboard web app is the browser UI for operating LocalStack workflows, reviewing integration metrics, comparing project performance, and validating project execution behavior.

## Run It
From the repository root:

```bash
npm install
npm --prefix apps/dashboard-api install
npm --prefix apps/dashboard install
npm run dashboard:dev
```

Defaults:
- Frontend: `http://localhost:5173`
- API: `http://127.0.0.1:7071`

Frontend only:

```bash
npm --prefix apps/dashboard run dev
```

## Configuration
The frontend calls the API via `VITE_DASHBOARD_API_BASE`.

- Default: `http://127.0.0.1:7071`
- Override example:

```bash
VITE_DASHBOARD_API_BASE=http://127.0.0.1:8080 npm --prefix apps/dashboard run dev
```

## Operator Walkthrough

### 1. Monitoring Tab
Use Monitoring for LocalStack health, run metrics, and service state checks.

Key workflows:
- Use `Search services` for service-name filtering.
- Use `Service filter`, `Status filter`, and `Window` to narrow the run/service view.
- Review top cards for LocalStack status, available/disabled services, latest run, average duration, and failures.
- Use `View all` in Service Health and `View all runs` in Recent Runs for expanded tables.
- Use `Ingest Metrics Artifacts` when no run data has been ingested yet.

Screenshots:
- Zero state (no runs ingested):

![Monitoring without runs](../../docs/images/monitoring-without-runs.png)

- Active state (runs ingested):

![Monitoring with runs](../../docs/images/monitoring-with-runs.png)

### 2. Compare Projects Tab
Use Compare Projects to align two project histories and inspect performance/reliability deltas.

Key workflows:
- Select `Left Project` and `Right Project`.
- Choose `Window (Runs)`.
- Click `Compare` to load summary cards and aligned run tables.
- Use `Export` to download CSV output of aligned comparisons.
- Review generated insights for directionally faster/slower behavior and pass/failure patterns.

Screenshots:
- Zero state:

![Compare projects without runs](../../docs/images/compare-projects-without-runs.png)

- Compared state:

![Compare projects with runs](../../docs/images/compare-projects-with-runs.png)

### 3. Execution Tab
Use Execution to run one project in isolation with a selected fixture or upload, inspect code, and stream logs.

Key workflows:
- Choose a fixture from `Fixture` and a target project from `Project`.
- Click `Run` to execute the selected project in direct mode.
- Use the left file tree plus search to inspect project source.
- Open files in the code pane and switch themes.
- Use log controls (`Clear`, `Copy`, `Download`, auto-scroll toggle) for execution output review.

Important scope note:
- Runs triggered on this page validate one project in isolation.
- Execution-tab runs do **not** ingest metrics automatically into Monitoring/Compare.

Screenshot:

![Execution without runs](../../docs/images/execution-without-runs.png)

### 4. Manage Fixtures Drawer (inside Execution)
Use `Manage Fixtures` to manage reusable `.txt` fixtures.

Supported actions:
- Select an existing fixture.
- Upload a `.txt` fixture with drag-and-drop or file picker.
- Generate a new fixture by name, size, and unit.

Screenshot:

![Manage fixtures drawer](../../docs/images/manage-fixtures-without-runs.png)

### 5. Platform Tab
Use Platform for LocalStack lifecycle actions, integration-suite orchestration, ingestion, and command history.

Key workflows:
- Run lifecycle actions: `Start LocalStack`, `Wait for Ready`, `Seed S3 Data`.
- Run `Ingest Metrics Artifacts` to import run artifacts into SQLite.
- Choose an `Integration fixture` and click `Run Integration Suite`.
- Review command output panel and command history table.
- Use Danger Zone actions (`Stop LocalStack`, `Reset LocalStack`). Reset requires typing `RESET` confirmation.

Screenshot:

![Platform without runs](../../docs/images/platform-without-runs.png)

## Walkthrough Video
[![Dashboard walkthrough video (click to play)](../../docs/images/monitoring-with-runs.png)](../../docs/videos/dashboard-walkthrough.mov)

Click the image to open the `.mov` walkthrough.

## Development Commands
- `npm --prefix apps/dashboard run build`
- `npm --prefix apps/dashboard run test`
- `npm --prefix apps/dashboard run preview`
