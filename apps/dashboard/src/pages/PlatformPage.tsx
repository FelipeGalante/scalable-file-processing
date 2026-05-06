import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { ProgressBar } from "../components/ProgressBar";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { DangerZone } from "../components/DangerZone";
import { MetricCard } from "../components/MetricCard";
import { PageToolbar } from "../components/PageToolbar";
import { ProjectDropdown, type DropdownOption } from "../components/ProjectDropdown";
import { SectionCard } from "../components/SectionCard";
import { StatusChip } from "../components/StatusChip";
import { TerminalPanel } from "../components/TerminalPanel";
import { ToggleSwitch } from "../components/ToggleSwitch";

type Action = "start" | "stop" | "wait" | "seed" | "reset";

interface CommandHistoryRow {
  id: string;
  command: string;
  status: "Success" | "Failed" | "Running";
  startedAt: string;
  durationSeconds: string;
  output: string;
}

function downloadText(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PlatformPage() {
  const [output, setOutput] = useState("");
  const [busyAction, setBusyAction] = useState<Action | "ingest" | "integration" | null>(null);
  const [confirmReset, setConfirmReset] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<CommandHistoryRow[]>([]);
  const [wrapLines, setWrapLines] = useState(false);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [healthStatus, setHealthStatus] = useState<"running" | "paused" | "starting">("starting");
  const [lastReadyCheck, setLastReadyCheck] = useState<string | null>(null);
  const [lastSeedTime, setLastSeedTime] = useState<string | null>(null);
  const [fixtures, setFixtures] = useState<string[]>([]);
  const [integrationFixture, setIntegrationFixture] = useState("");

  const refreshHealth = async () => {
    try {
      const response = await api.localstackHealth();
      setHealth(response.health || null);
      setHealthStatus(response.health ? "running" : "starting");
      setLastReadyCheck(new Date().toLocaleTimeString());
    } catch (_err) {
      setHealthStatus("paused");
    }
  };

  useEffect(() => {
    refreshHealth();
    api
      .getFixtures()
      .then((response) => {
        setFixtures(response.fixtures || []);
      })
      .catch(() => {
        setFixtures([]);
      });
  }, []);

  const pushHistory = (row: CommandHistoryRow) => {
    setHistory((prev) => [row, ...prev].slice(0, 20));
  };

  const runAction = async (action: Action, commandLabel: string) => {
    const startedAt = new Date();
    const baseRow: CommandHistoryRow = {
      id: `${action}-${Date.now()}`,
      command: commandLabel,
      status: "Running",
      startedAt: startedAt.toLocaleTimeString(),
      durationSeconds: "-",
      output: "",
    };

    pushHistory(baseRow);

    try {
      setBusyAction(action);
      setError("");
      const result = await api.localstackAction(action, action === "reset" ? confirmReset : undefined);
      const ended = Date.now();
      const duration = ((ended - startedAt.getTime()) / 1000).toFixed(1);
      const status = result.ok ? "Success" : "Failed";
      const commandOutput = result.output || `${commandLabel} completed.`;
      setOutput(commandOutput);

      setHistory((prev) =>
        prev.map((row) =>
          row.id === baseRow.id
            ? {
                ...row,
                status,
                durationSeconds: `${duration}s`,
                output: commandOutput,
              }
            : row
        )
      );

      if (action === "seed" && result.ok) {
        setLastSeedTime(new Date().toLocaleTimeString());
      }

      await refreshHealth();
    } catch (err) {
      const ended = Date.now();
      const duration = ((ended - startedAt.getTime()) / 1000).toFixed(1);
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setOutput(message);
      setHistory((prev) =>
        prev.map((row) =>
          row.id === baseRow.id
            ? {
                ...row,
                status: "Failed",
                durationSeconds: `${duration}s`,
                output: message,
              }
            : row
        )
      );
    } finally {
      setBusyAction(null);
    }
  };

  const ingestArtifacts = async () => {
    const startedAt = new Date();
    const rowId = `ingest-${Date.now()}`;
    pushHistory({
      id: rowId,
      command: "Ingest Metrics Artifacts",
      status: "Running",
      startedAt: startedAt.toLocaleTimeString(),
      durationSeconds: "-",
      output: "",
    });

    try {
      setBusyAction("ingest");
      const result = await api.ingestDiscover();
      const outputText = `Ingested ${result.ingested} run artifact(s).`;
      setOutput(outputText);
      const duration = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
      setHistory((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
                ...row,
                status: "Success",
                durationSeconds: `${duration}s`,
                output: outputText,
              }
            : row
        )
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setOutput(message);
      const duration = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
      setHistory((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
                ...row,
                status: "Failed",
                durationSeconds: `${duration}s`,
                output: message,
              }
            : row
        )
      );
    } finally {
      setBusyAction(null);
    }
  };

  const runIntegrationSuite = async () => {
    const startedAt = new Date();
    const rowId = `integration-${Date.now()}`;
    const fixtureLabel = integrationFixture ? ` (fixture: ${integrationFixture})` : "";
    pushHistory({
      id: rowId,
      command: `Run Integration Suite${fixtureLabel}`,
      status: "Running",
      startedAt: startedAt.toLocaleTimeString(),
      durationSeconds: "-",
      output: "",
    });

    try {
      setBusyAction("integration");
      setError("");
      const result = await api.runIntegrationSuite(integrationFixture || undefined);
      const duration = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
      const status = result.suite.success ? "Success" : "Failed";
      const warningText = result.ingestion.warnings?.length
        ? `\nSkipped ${result.ingestion.warnings.length} invalid artifact(s):\n${result.ingestion.warnings.join("\n")}`
        : "";
      const ingestionSummary = result.ingestion.ok
        ? `\n\nIngested ${result.ingestion.ingested} run artifact(s).${warningText}`
        : `\n\nIngestion failed: ${result.ingestion.error || "unknown error"}`;
      const commandOutput = `${result.output}${ingestionSummary}`;
      setOutput(commandOutput);
      setHistory((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
                ...row,
                status,
                durationSeconds: `${duration}s`,
                output: commandOutput,
              }
            : row
        )
      );
      await refreshHealth();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setOutput(message);
      const duration = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
      setHistory((prev) =>
        prev.map((row) =>
          row.id === rowId
            ? {
                ...row,
                status: "Failed",
                durationSeconds: `${duration}s`,
                output: message,
              }
            : row
        )
      );
    } finally {
      setBusyAction(null);
    }
  };

  const latestCommand = history[0];

  const readyStatus = useMemo(() => {
    if (healthStatus !== "running") return "Not Ready";
    return "Ready";
  }, [healthStatus]);

  const seededStatus = lastSeedTime ? "Seeded" : "Not seeded";
  const integrationFixtureOptions = useMemo<DropdownOption[]>(
    () => [
      { id: "", name: "Default seed fixture", phase: "fixture" },
      ...fixtures.map((fixture) => ({ id: fixture, name: fixture, phase: "fixture" })),
    ],
    [fixtures]
  );

  const historyColumns: Array<DataTableColumn<CommandHistoryRow>> = [
    { id: "command", header: "Command", cell: (row) => row.command },
    { id: "status", header: "Status", cell: (row) => <StatusChip status={row.status} /> },
    { id: "started", header: "Started", cell: (row) => row.startedAt },
    { id: "duration", header: "Duration", cell: (row) => row.durationSeconds },
  ];

  return (
    <div className="page-stack page-shell-static platform-page-shell">
      {busyAction ? <ProgressBar visible={true} /> : null}
      {error ? <p className="error">{error}</p> : null}

      <PageToolbar>
        <button className="primary" disabled={!!busyAction} onClick={() => runAction("start", "Start LocalStack")}>
          Start LocalStack
        </button>
        <button disabled={!!busyAction} onClick={() => runAction("wait", "Wait for Ready")}>
          Wait for Ready
        </button>
        <button disabled={!!busyAction} onClick={() => runAction("seed", "Seed S3 Data")}>
          Seed S3 Data
        </button>
        <button disabled={!!busyAction} onClick={ingestArtifacts}>
          Ingest Metrics Artifacts
        </button>
        <label className="field" style={{ minWidth: 260 }}>
          Integration fixture
          <ProjectDropdown
            projects={integrationFixtureOptions}
            value={integrationFixture}
            onChange={setIntegrationFixture}
            placeholder="Default seed fixture"
            filterPlaceholder="Filter fixtures..."
            ariaLabel="Integration fixture"
            grouped={false}
            showGroupLabels={false}
          />
        </label>
        <button className="primary" disabled={!!busyAction} onClick={runIntegrationSuite}>
          Run Integration Suite
        </button>
      </PageToolbar>

      <div className="metrics-grid">
        <MetricCard
          label="LocalStack Status"
          value={healthStatus === "running" ? "Running" : healthStatus === "paused" ? "Paused" : "Starting"}
          subtext="http://localhost:4566"
          status={<span className={`status-dot ${healthStatus}`} aria-hidden="true" />}
        />
        <MetricCard label="Ready" value={readyStatus} subtext={lastReadyCheck ? `Last checked: ${lastReadyCheck}` : "-"} />
        <MetricCard label="S3 Seeded" value={seededStatus} subtext={lastSeedTime ? `Last seeded: ${lastSeedTime}` : "-"} />
        <MetricCard label="Last Command" value={latestCommand?.command || "None"} subtext={latestCommand?.startedAt || "-"} />
        <MetricCard
          label="Last Command Status"
          value={latestCommand?.status || "-"}
          subtext={latestCommand?.durationSeconds ? `Completed in ${latestCommand.durationSeconds}` : "-"}
          status={latestCommand ? <StatusChip status={latestCommand.status} /> : undefined}
        />
      </div>

      <div className="layout-two-column-even platform-main-grid">
        <TerminalPanel
          title="Command Output"
          output={output}
          wrapLines={wrapLines}
          controls={
            <div className="inline-controls logs-controls">
              <button className="logs-control-btn" onClick={() => setOutput("")}>Clear</button>
              <button className="logs-control-btn" onClick={() => navigator.clipboard.writeText(output || "")}>Copy</button>
              <button className="logs-control-btn" onClick={() => downloadText(output || "", `platform-output-${Date.now()}.txt`)}>Download</button>
              <ToggleSwitch checked={wrapLines} onChange={setWrapLines} label="Wrap lines" />
            </div>
          }
          emptyTitle="No command output yet"
          emptyDescription="Run a lifecycle action to see command output here."
        />

        <SectionCard title="Command History">
          <DataTable
            columns={historyColumns}
            rows={history}
            getRowKey={(row) => row.id}
            maxHeight={360}
            footer={`Showing ${history.length ? `1-${history.length}` : "0"} of ${history.length}`}
            emptyState={<p className="muted">No command history yet.</p>}
          />
        </SectionCard>
      </div>

      <DangerZone>
        <div className="danger-zone-header">Danger Zone</div>
        <p className="danger-zone-body">These actions are destructive and may result in data loss or downtime.</p>

        <div className="danger-zone-actions">
          <button disabled={!!busyAction} onClick={() => runAction("stop", "Stop LocalStack")}>
            Stop LocalStack
          </button>
          <button className="danger" disabled={!!busyAction || confirmReset !== "RESET"} onClick={() => runAction("reset", "Reset LocalStack")}>
            Reset LocalStack
          </button>
          <label className="field" style={{ minWidth: 220 }}>
            Type RESET to confirm
            <input value={confirmReset} onChange={(event) => setConfirmReset(event.target.value)} placeholder="Type RESET" />
          </label>
        </div>
      </DangerZone>
    </div>
  );
}
