import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import type { RunRecord } from "../types";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { PageToolbar } from "../components/PageToolbar";
import { ProjectDropdown } from "../components/ProjectDropdown";
import { SectionCard } from "../components/SectionCard";
import { StatusChip } from "../components/StatusChip";

interface ServiceRow {
  name: string;
  status: string;
}

function formatDuration(ms: number) {
  return `${Math.round(ms / 1000)}s`;
}

export function MonitoringPage() {
  const isMountedRef = useRef(true);
  const [localstack, setLocalstack] = useState<Record<string, unknown> | null>(null);
  const [localstackStatus, setLocalstackStatus] = useState<"running" | "starting" | "paused">("starting");
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [windowRuns, setWindowRuns] = useState(20);
  const [showAllServices, setShowAllServices] = useState(false);

  const load = async () => {
    if (!isMountedRef.current) return;
    setLoading(true);
    try {
      const [health, runData] = await Promise.all([api.localstackHealth(), api.runs(windowRuns)]);
      if (!isMountedRef.current) return;
      setLocalstack(health.health ?? null);
      if (health.ok && health.health?.services) {
        setLocalstackStatus("running");
      } else {
        setLocalstackStatus("starting");
      }
      setRuns(runData.runs as RunRecord[]);
    } catch (error) {
      if (isMountedRef.current) {
        setLocalstackStatus("paused");
        setLocalstack(null);
        console.debug("Monitoring load skipped health error:", error);
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    load();
    return () => {
      isMountedRef.current = false;
    };
  }, [windowRuns]);

  const services = useMemo<ServiceRow[]>(() => {
    const map = (localstack?.services as Record<string, string>) || {};
    return Object.entries(map).map(([name, state]) => ({ name, status: state }));
  }, [localstack]);

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      const matchesSearch = service.name.toLowerCase().includes(search.toLowerCase());
      const matchesService = serviceFilter === "all" || service.name === serviceFilter;
      const matchesStatus = statusFilter === "all" || service.status.toLowerCase() === statusFilter;
      return matchesSearch && matchesService && matchesStatus;
    });
  }, [services, search, serviceFilter, statusFilter]);

  const visibleServices = useMemo(() => {
    return showAllServices ? filteredServices : filteredServices.slice(0, 8);
  }, [filteredServices, showAllServices]);

  const latestRun = runs[0];

  const summary = useMemo(() => {
    const totalServices = services.length;
    const availableServices = services.filter((service) => service.status === "available").length;
    const disabledServices = services.filter((service) => service.status === "disabled").length;
    const avgDuration = runs.length
      ? Math.round(runs.reduce((acc, run) => acc + run.duration_ms, 0) / runs.length / 1000)
      : null;
    const totalProjects = latestRun ? latestRun.passed_projects + latestRun.failed_projects : null;

    return {
      totalServices,
      availableServices,
      disabledServices,
      avgDuration,
      latestStatus: latestRun?.status || "No runs",
      latestProjects: totalProjects,
      latestFailed: latestRun?.failed_projects,
      latestPassed: latestRun?.passed_projects,
    };
  }, [services, runs, latestRun]);

  const serviceColumns: Array<DataTableColumn<ServiceRow>> = [
    { id: "service", header: "Service", cell: (row) => row.name },
    { id: "status", header: "Status", cell: (row) => <StatusChip status={row.status} /> },
  ];

  const runColumns: Array<DataTableColumn<RunRecord>> = [
    { id: "run", header: "Run ID", cell: (row) => row.run_id },
    { id: "status", header: "Status", cell: (row) => <StatusChip status={row.status} /> },
    { id: "start", header: "Start", cell: (row) => new Date(row.started_at).toLocaleString() },
    { id: "duration", header: "Duration", cell: (row) => formatDuration(row.duration_ms) },
    {
      id: "projects",
      header: "Projects",
      cell: (row) => `${row.passed_projects} / ${row.passed_projects + row.failed_projects}`,
    },
    { id: "failed", header: "Failed Projects", cell: (row) => row.failed_projects },
    { id: "actions", header: "Actions", cell: () => <button className="icon-button">...</button> },
  ];

  const serviceFilterOptions = useMemo(
    () => [
      { id: "all", name: "All Services", phase: "service" },
      ...services.map((service) => ({ id: service.name, name: service.name, phase: "service" })),
    ],
    [services]
  );

  const statusFilterOptions = useMemo(
    () => [
      { id: "all", name: "Status: All", phase: "status" },
      { id: "available", name: "Available", phase: "status" },
      { id: "disabled", name: "Disabled", phase: "status" },
    ],
    []
  );

  const windowOptions = useMemo(
    () => [
      { id: "20", name: "Last 20 runs", phase: "window" },
      { id: "10", name: "Last 10 runs", phase: "window" },
      { id: "4", name: "Last 4 runs", phase: "window" },
    ],
    []
  );

  return (
    <div className="page-stack page-shell-static monitoring-page-shell">
      {loading ? <p>Loading monitoring data...</p> : null}
      <PageToolbar actions={<button onClick={load}>Refresh</button>}>
        <label className="field">
          Search services
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search services"
            aria-label="Search services"
          />
        </label>

        <label className="field">
          Service filter
          <ProjectDropdown
            projects={serviceFilterOptions}
            value={serviceFilter}
            onChange={setServiceFilter}
            placeholder="All Services"
            filterPlaceholder="Filter services..."
            ariaLabel="Service filter"
            grouped={false}
            showGroupLabels={false}
          />
        </label>

        <label className="field">
          Status filter
          <ProjectDropdown
            projects={statusFilterOptions}
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="Status: All"
            filterPlaceholder="Filter statuses..."
            ariaLabel="Status filter"
            searchable={false}
            grouped={false}
            showGroupLabels={false}
          />
        </label>

        <label className="field">
          Window
          <ProjectDropdown
            projects={windowOptions}
            value={String(windowRuns)}
            onChange={(value) => setWindowRuns(Number(value))}
            placeholder="Last 20 runs"
            filterPlaceholder="Filter windows..."
            ariaLabel="Window"
            searchable={false}
            grouped={false}
            showGroupLabels={false}
          />
        </label>
      </PageToolbar>

      <div className="metrics-grid">
        <MetricCard
          label="LocalStack Status"
          value={localstackStatus === "running" ? "Running" : localstackStatus === "paused" ? "Paused" : "Starting"}
          subtext="localhost:4566"
          status={<span className={`status-dot ${localstackStatus}`} aria-hidden="true" />}
        />
        <MetricCard
          label="Available Services"
          value={summary.availableServices}
          subtext={`of ${summary.totalServices || "-"}`}
        />
        <MetricCard
          label="Disabled Services"
          value={summary.disabledServices}
          subtext={`of ${summary.totalServices || "-"}`}
        />
        <MetricCard
          label="Latest Run"
          value={latestRun ? latestRun.status : "Not available"}
          subtext={
            latestRun
              ? `${summary.latestPassed ?? 0} / ${summary.latestProjects ?? 0} projects`
              : "No runs ingested"
          }
          status={latestRun ? <StatusChip status={latestRun.status} /> : undefined}
        />
        <MetricCard
          label="Avg Duration"
          value={summary.avgDuration !== null ? `${summary.avgDuration}s` : "-"}
          subtext="vs last 20 runs"
        />
        <MetricCard
          label="Failed Projects"
          value={summary.latestFailed ?? "-"}
          subtext={summary.latestProjects ? `of ${summary.latestProjects}` : "of -"}
        />
      </div>

      <div className="layout-two-column monitoring-main-grid">
        <SectionCard
          title="Service Health"
          actions={
            <button onClick={() => setShowAllServices((value) => !value)}>
              {showAllServices ? "Show less" : "View all"}
            </button>
          }
        >
          <label className="field full-width" style={{ marginBottom: 10 }}>
            Search services
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search services"
            />
          </label>

          <DataTable
            columns={serviceColumns}
            rows={visibleServices}
            getRowKey={(row) => row.name}
            maxHeight={360}
            emptyState={<EmptyState title="No matching services" description="Adjust filters to see service health." />}
            footer={`Showing ${visibleServices.length ? `1-${visibleServices.length}` : "0"} of ${filteredServices.length} services`}
          />
        </SectionCard>

        <SectionCard title="Recent Runs (Integration Suite)" actions={<button onClick={load}>View all runs</button>}>
          <DataTable
            columns={runColumns}
            rows={runs}
            getRowKey={(row) => row.run_id}
            maxHeight={460}
            emptyState={
              <EmptyState
                title="No runs ingested yet"
                description="Ingest integration-suite metrics artifacts to see monitoring data here."
                actionLabel="Ingest Metrics Artifacts"
                onAction={async () => {
                  await api.ingestDiscover();
                  await load();
                }}
              />
            }
            footer={`Showing ${runs.length ? `1-${runs.length}` : "0"} of ${runs.length} runs`}
          />
        </SectionCard>
      </div>
    </div>
  );
}
