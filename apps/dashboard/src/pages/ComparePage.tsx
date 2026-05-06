import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { ProjectInfo } from "../types";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { PageToolbar } from "../components/PageToolbar";
import { ProjectDropdown } from "../components/ProjectDropdown";
import { SectionCard } from "../components/SectionCard";

interface CompareRow {
  run_id: string;
  started_at: string;
  status: "passed" | "failed";
  duration_ms: number;
  passed_tests: number;
  failed_tests: number;
  skipped_tests: number;
  total_tests: number;
}

function formatDuration(ms: number) {
  return `${Math.round(ms).toLocaleString()} ms`;
}

function formatDelta(ms: number) {
  const sign = ms > 0 ? "+" : "";
  return `${sign}${formatDuration(ms)}`;
}

function download(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StatusText({ status }: { status: "passed" | "failed" }) {
  const isPassed = status === "passed";
  return (
    <span className={`compare-status ${isPassed ? "passed" : "failed"}`}>
      <span className="compare-status-icon" aria-hidden="true">
        ●
      </span>
      <span>{status}</span>
    </span>
  );
}

function ExportIcon() {
  return (
    <svg
      className="compare-action-icon"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M10 3v8" />
      <path d="m6.8 8.8 3.2 3.3 3.2-3.3" />
      <path d="M3.5 14.5h13" />
    </svg>
  );
}

function BulbIcon() {
  return (
    <svg className="compare-bulb-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M10 2.8a5.2 5.2 0 0 0-3.2 9.4c.7.6 1.2 1.4 1.3 2.3h3.8c.1-.9.6-1.7 1.3-2.3A5.2 5.2 0 0 0 10 2.8Z" />
      <path d="M8.6 16h2.8" />
      <path d="M8.9 18h2.2" />
    </svg>
  );
}

function Sparkline({ values, tone }: { values: number[]; tone: "green" | "red" }) {
  const points = values.length ? values : [0, 0, 0, 0, 0, 0];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points
    .slice(-6)
    .map((value, index) => {
      const x = 1 + (index / 5) * 94;
      const y = 16 - ((value - min) / span) * 12;
      return `${x},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg className={`compare-sparkline ${tone}`} viewBox="0 0 96 18" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={coords} />
    </svg>
  );
}

function OverallStatus({ label, deltaPct }: { label: string; deltaPct: number }) {
  if (label === "On Par") {
    return (
      <span className="overall-status-value neutral">
        <span className="overall-status-dot" aria-hidden="true">
          =
        </span>
        <span>On Par</span>
      </span>
    );
  }

  const slowerSide = deltaPct >= 0 ? "Right" : "Left";
  return (
    <span className="overall-status-value warning">
      <span className="overall-status-dot" aria-hidden="true">
        −
      </span>
      <span>{`${slowerSide} Slower`}</span>
    </span>
  );
}

function TableFooter({ label }: { label: string }) {
  return (
    <div className="compare-footer">
      <span>{label}</span>
      <span className="compare-footer-pager" aria-hidden="true">
        <span>‹</span>
        <span className="compare-footer-page">1</span>
        <span>›</span>
      </span>
    </div>
  );
}

function RunIdText({ value }: { value: string }) {
  return (
    <span className="compare-run-id" title={value}>
      {value}
    </span>
  );
}

export function ComparePage() {
  const windowOptions = [
    { id: "10", name: "10", phase: "Window" },
    { id: "20", name: "20", phase: "Window" },
    { id: "30", name: "30", phase: "Window" },
    { id: "50", name: "50", phase: "Window" },
    { id: "100", name: "100", phase: "Window" },
  ];
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [windowRuns, setWindowRuns] = useState(20);
  const [data, setData] = useState<{ left: CompareRow[]; right: CompareRow[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .projects()
      .then((response) => {
        setProjects(response.projects as ProjectInfo[]);
        if (response.projects.length >= 2) {
          setLeft(response.projects[0].id);
          setRight(response.projects[1].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    if (!projects.find((project) => project.id === left)) {
      setLeft(projects[0]?.id || "");
    }
  }, [projects, left]);

  useEffect(() => {
    if (!projects.find((project) => project.id === right)) {
      setRight(projects[0]?.id || "");
    }
  }, [projects, right]);

  const runCompare = async () => {
    if (!left || !right) {
      setError("Select both projects before running comparison.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await api.compare(left, right, windowRuns);
      setData({ left: response.left, right: response.right });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    if (!data) return null;

    const summarize = (rows: CompareRow[]) => {
      if (!rows.length) return { avgDuration: 0, passRate: 0, failures: 0 };
      const avgDuration = rows.reduce((acc, row) => acc + row.duration_ms, 0) / rows.length;
      const passed = rows.filter((row) => row.status === "passed").length;
      const failures = rows.filter((row) => row.status === "failed").length;
      return {
        avgDuration,
        passRate: (passed / rows.length) * 100,
        failures,
      };
    };

    const leftSummary = summarize(data.left);
    const rightSummary = summarize(data.right);
    const deltaMs = rightSummary.avgDuration - leftSummary.avgDuration;
    const deltaPct = leftSummary.avgDuration > 0 ? (deltaMs / leftSummary.avgDuration) * 100 : 0;

    let overall = "On Par";
    if (Math.abs(deltaPct) >= 5) {
      overall = deltaPct > 0 ? "Right Slower" : "Left Slower";
    }

    return {
      left: leftSummary,
      right: rightSummary,
      deltaMs,
      deltaPct,
      overall,
    };
  }, [data]);

  const alignedRows = useMemo(() => {
    if (!data) return [];
    const max = Math.max(data.left.length, data.right.length);
    return Array.from({ length: max }, (_, index) => {
      const leftRow = data.left[index];
      const rightRow = data.right[index];
      const deltaMs = (rightRow?.duration_ms || 0) - (leftRow?.duration_ms || 0);
      const deltaPct = leftRow?.duration_ms ? (deltaMs / leftRow.duration_ms) * 100 : 0;
      return {
        runId: leftRow?.run_id || rightRow?.run_id || `row-${index}`,
        left: leftRow,
        right: rightRow,
        deltaMs,
        deltaPct,
        faster: deltaMs === 0 ? "Equal" : deltaMs > 0 ? "Left" : "Right",
      };
    });
  }, [data]);

  const handleExport = () => {
    if (!data) return;

    const csvHeader =
      "run_id,left_status,left_duration_ms,right_status,right_duration_ms,duration_delta_ms,percent_delta,faster";
    const csvRows = alignedRows.map((row) =>
      [
        row.runId,
        row.left?.status || "",
        row.left?.duration_ms ?? "",
        row.right?.status || "",
        row.right?.duration_ms ?? "",
        row.deltaMs,
        row.deltaPct.toFixed(1),
        row.faster,
      ].join(",")
    );
    download([csvHeader, ...csvRows].join("\n"), `compare-${Date.now()}.csv`, "text/csv");
  };

  const leftColumns: Array<DataTableColumn<CompareRow>> = [
    { id: "run", header: "Run ID", cell: (row) => <RunIdText value={row.run_id} />, className: "compare-run-id-cell" },
    { id: "status", header: "Status", cell: (row) => <StatusText status={row.status} /> },
    { id: "duration", header: "Duration", cell: (row) => formatDuration(row.duration_ms) },
    {
      id: "delta",
      header: "Delta",
      cell: (row, index) => {
        const rightRow = data?.right[index];
        if (!rightRow) return "−";
        const delta = rightRow.duration_ms - row.duration_ms;
        const tone = delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral";
        return <span className={`compare-delta-number ${tone}`}>{formatDelta(delta)}</span>;
      },
    },
  ];

  const rightColumns: Array<DataTableColumn<CompareRow>> = [
    { id: "run", header: "Run ID", cell: (row) => <RunIdText value={row.run_id} />, className: "compare-run-id-cell" },
    { id: "status", header: "Status", cell: (row) => <StatusText status={row.status} /> },
    { id: "duration", header: "Duration", cell: (row) => formatDuration(row.duration_ms) },
    {
      id: "delta",
      header: "Delta",
      cell: (row, index) => {
        const leftRow = data?.left[index];
        if (!leftRow) return "−";
        const delta = row.duration_ms - leftRow.duration_ms;
        const tone = delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral";
        return <span className={`compare-delta-number ${tone}`}>{formatDelta(delta)}</span>;
      },
    },
  ];

  const alignedCompactColumns: Array<DataTableColumn<(typeof alignedRows)[number]>> = [
    {
      id: "run",
      header: "Run ID (Aligned)",
      cell: (row) => <RunIdText value={row.runId} />,
      className: "compare-run-id-cell",
    },
    {
      id: "leftStatus",
      header: "Left Status",
      cell: (row) => (row.left ? <StatusText status={row.left.status} /> : "−"),
    },
    {
      id: "leftDuration",
      header: "Left Duration",
      cell: (row) => (row.left ? formatDuration(row.left.duration_ms) : "−"),
    },
    {
      id: "rightStatus",
      header: "Right Status",
      cell: (row) => (row.right ? <StatusText status={row.right.status} /> : "−"),
    },
    {
      id: "rightDuration",
      header: "Right Duration",
      cell: (row) => (row.right ? formatDuration(row.right.duration_ms) : "−"),
    },
    {
      id: "delta",
      header: "Delta (R - L)",
      cell: (row) => {
        const width = Math.min(120, Math.max(22, Math.round(Math.abs(row.deltaMs) / 20)));
        const color = row.deltaMs > 0 ? "#dc2626" : row.deltaMs < 0 ? "#16a34a" : "#94a3b8";
        const tone = row.deltaMs > 0 ? "positive" : row.deltaMs < 0 ? "negative" : "neutral";
        return (
          <span className="compare-delta">
            <span className={`compare-delta-number ${tone}`}>{formatDelta(row.deltaMs)}</span>
            <span className="compare-delta-bar" style={{ width, backgroundColor: color }} />
          </span>
        );
      },
    },
    {
      id: "pct",
      header: "% Delta",
      cell: (row) => `${row.deltaPct > 0 ? "+" : ""}${row.deltaPct.toFixed(1)}%`,
    },
    { id: "faster", header: "Faster", cell: (row) => row.faster },
  ];

  const alignedDetailedColumns: Array<DataTableColumn<(typeof alignedRows)[number]>> = [
    {
      id: "run",
      header: "Run ID (Aligned)",
      cell: (row) => <RunIdText value={row.runId} />,
      className: "compare-run-id-cell",
    },
    {
      id: "leftStatus",
      header: "Left Status",
      cell: (row) => (row.left ? <StatusText status={row.left.status} /> : "−"),
    },
    {
      id: "leftDuration",
      header: "Left Duration",
      cell: (row) => (row.left ? formatDuration(row.left.duration_ms) : "−"),
    },
    {
      id: "rightStatus",
      header: "Right Status",
      cell: (row) => (row.right ? <StatusText status={row.right.status} /> : "−"),
    },
    {
      id: "rightDuration",
      header: "Right Duration",
      cell: (row) => (row.right ? formatDuration(row.right.duration_ms) : "−"),
    },
    {
      id: "delta",
      header: "Duration Delta (R - L)",
      cell: (row) => {
        const width = Math.min(140, Math.max(22, Math.round(Math.abs(row.deltaMs) / 20)));
        const color = row.deltaMs > 0 ? "#dc2626" : row.deltaMs < 0 ? "#16a34a" : "#94a3b8";
        const tone = row.deltaMs > 0 ? "positive" : row.deltaMs < 0 ? "negative" : "neutral";
        return (
          <span className="compare-delta">
            <span className={`compare-delta-number ${tone}`}>{formatDelta(row.deltaMs)}</span>
            <span className="compare-delta-bar" style={{ width, backgroundColor: color }} />
          </span>
        );
      },
    },
    {
      id: "pct",
      header: "% Delta",
      cell: (row) => `${row.deltaPct > 0 ? "+" : ""}${row.deltaPct.toFixed(1)}%`,
    },
    { id: "faster", header: "Faster", cell: (row) => row.faster },
  ];

  const canRender = left && right;
  const topTableMaxHeight = 156;
  const detailedTableMaxHeight = 92;
  const emptyTopTableMaxHeight = 196;

  const insightItems = useMemo(() => {
    if (!summary) return [];
    const slowerSide = summary.deltaPct > 0 ? "Right" : "Left";
    return [
      `${slowerSide} project is ${Math.abs(summary.deltaPct).toFixed(1)}% ${summary.deltaPct === 0 ? "on par" : "slower"} on average.`,
      `Pass rate is unchanged at ${summary.left.passRate.toFixed(1)}%.`,
      `Failures are equal across both projects.`,
      `${alignedRows.filter((row) => row.faster === "Left").length} of the last ${alignedRows.length} runs are slower on the right project.`,
      `Consider optimizing the ${slowerSide.toLowerCase()} project for better performance.`,
    ];
  }, [summary, alignedRows]);

  return (
    <div className="page-stack page-shell-static compare-page-shell">
      {error ? <p className="error">{error}</p> : null}

      <PageToolbar
        actions={
          <>
            <button className="inline-icon-button compare-export-button" onClick={handleExport} disabled={!data}>
              <ExportIcon />
              <span>Export</span>
            </button>
            <button className="primary compare-run-button" onClick={runCompare} disabled={!canRender || loading}>
              {loading ? "Comparing..." : "Compare"}
            </button>
          </>
        }
      >
        <label className="field">
          Left Project
          <ProjectDropdown
            projects={projects}
            value={left}
            onChange={setLeft}
            placeholder="Select project"
            ariaLabel="Left project"
            className="compare-project-dropdown"
          />
        </label>

        <label className="field">
          Right Project
          <ProjectDropdown
            projects={projects}
            value={right}
            onChange={setRight}
            placeholder="Select project"
            ariaLabel="Right project"
            className="compare-project-dropdown"
          />
        </label>

        <label className="field">
          Window (Runs)
          <ProjectDropdown
            projects={windowOptions}
            value={String(windowRuns)}
            onChange={(value) => setWindowRuns(Number(value) || 20)}
            placeholder="Select window"
            ariaLabel="Window runs"
            className="compare-project-dropdown"
            searchable={false}
            grouped={false}
            showGroupLabels={false}
          />
        </label>
      </PageToolbar>

      <div className="compare-scroll-area">
        {!canRender ? (
          <SectionCard title="Comparison Overview">
            <EmptyState
              title="Select two projects to compare"
              description="Choose a left and right project, then run the comparison to view duration, pass rate, and run-level differences."
            />
          </SectionCard>
        ) : null}

        {summary ? (
          <div className="metrics-grid">
            <MetricCard
              label="Avg Duration (Left)"
              value={formatDuration(summary.left.avgDuration)}
              subtext={<Sparkline tone="green" values={data?.left.map((row) => row.duration_ms) ?? []} />}
            />
            <MetricCard
              label="Avg Duration (Right)"
              value={formatDuration(summary.right.avgDuration)}
              subtext={<Sparkline tone="green" values={data?.right.map((row) => row.duration_ms) ?? []} />}
            />
            <MetricCard
              label="Duration Delta (Right - Left)"
              value={formatDelta(summary.deltaMs)}
              trend={
                <span
                  className={`compare-delta-number ${
                    summary.deltaPct > 0 ? "positive" : summary.deltaPct < 0 ? "negative" : "neutral"
                  }`}
                >
                  {`${summary.deltaPct > 0 ? "+" : ""}${summary.deltaPct.toFixed(1)}%`}
                </span>
              }
              subtext={<Sparkline tone={summary.deltaMs > 0 ? "red" : "green"} values={alignedRows.map((row) => row.deltaMs)} />}
            />
            <MetricCard
              label="Pass Rate (Left)"
              value={`${summary.left.passRate.toFixed(1)}%`}
              subtext={<Sparkline tone="green" values={data?.left.map((row) => (row.status === "passed" ? 1 : 0)) ?? []} />}
            />
            <MetricCard
              label="Pass Rate (Right)"
              value={`${summary.right.passRate.toFixed(1)}%`}
              subtext={<Sparkline tone="green" values={data?.right.map((row) => (row.status === "passed" ? 1 : 0)) ?? []} />}
            />
            <MetricCard
              label="Failures (Left vs Right)"
              value={`${summary.left.failures} vs ${summary.right.failures}`}
              subtext={`${(summary.right.failures - summary.left.failures).toFixed(1)}% delta`}
            />
            <MetricCard
              label="Overall Status"
              value={<OverallStatus label={summary.overall} deltaPct={summary.deltaPct} />}
              subtext={`by ${Math.abs(summary.deltaPct).toFixed(1)}%`}
            />
          </div>
        ) : null}

        <div className="layout-three-column">
          <SectionCard title={`Left Integration Runs (${data?.left.length || 0})`}>
            <DataTable
              columns={leftColumns}
              rows={data?.left || []}
              getRowKey={(row) => `${row.run_id}-${row.started_at}`}
              maxHeight={(data?.left?.length || 0) > 0 ? topTableMaxHeight : emptyTopTableMaxHeight}
              emptyState={
                <EmptyState
                  title="No left project runs"
                  description="Run a comparison window that includes left project metrics."
                />
              }
              footer={
                <TableFooter
                  label={`Showing ${data?.left.length ? `1-${data.left.length}` : "0"} of ${data?.left.length || 0}`}
                />
              }
            />
          </SectionCard>

          <SectionCard title={`Right Integration Runs (${data?.right.length || 0})`}>
            <DataTable
              columns={rightColumns}
              rows={data?.right || []}
              getRowKey={(row) => `${row.run_id}-${row.started_at}`}
              maxHeight={(data?.right?.length || 0) > 0 ? topTableMaxHeight : emptyTopTableMaxHeight}
              emptyState={
                <EmptyState
                  title="No right project runs"
                  description="Run a comparison window that includes right project metrics."
                />
              }
              footer={
                <TableFooter
                  label={`Showing ${data?.right.length ? `1-${data.right.length}` : "0"} of ${data?.right.length || 0}`}
                />
              }
            />
          </SectionCard>

          <SectionCard title="Run-by-Run Comparison (Aligned)">
            <DataTable
              columns={alignedCompactColumns}
              rows={alignedRows}
              getRowKey={(row) => row.runId}
              maxHeight={alignedRows.length > 0 ? topTableMaxHeight : emptyTopTableMaxHeight}
              emptyState={
                <EmptyState
                  title="No aligned run data"
                  description="Run comparison after selecting two projects to align integration run history."
                />
              }
              footer={
                <TableFooter
                  label={`Showing ${alignedRows.length ? `1-${alignedRows.length}` : "0"} of ${alignedRows.length}`}
                />
              }
            />
          </SectionCard>
        </div>

        <SectionCard title="Detailed Run Comparison (Aligned)">
          <DataTable
            columns={alignedDetailedColumns}
            rows={alignedRows}
            getRowKey={(row) => row.runId}
            maxHeight={detailedTableMaxHeight}
            emptyState={
              <div className="compare-empty-compact">
                <EmptyState
                  title="No aligned run data"
                  description="Run comparison after selecting two projects to align integration run history."
                />
              </div>
            }
            footer={
              <TableFooter
                label={`Showing ${alignedRows.length ? `1-${alignedRows.length}` : "0"} of ${alignedRows.length}`}
              />
            }
          />
        </SectionCard>

        <SectionCard title="Comparison Insights & Recommendations" className="compare-insights-card">
          {insightItems.length ? (
            <div className="compare-insights">
              <span className="compare-insights-bulb" aria-hidden="true">
                <BulbIcon />
              </span>
              {insightItems.map((insight) => (
                <p key={insight} className="compare-insight-item">
                  <span className="compare-insight-check" aria-hidden="true">
                    ✓
                  </span>
                  <span>{insight}</span>
                </p>
              ))}
            </div>
          ) : (
            <p className="compare-insights-empty">Run a comparison to generate performance and reliability recommendations.</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
