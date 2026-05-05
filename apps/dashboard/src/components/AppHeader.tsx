interface AppHeaderProps {
  status: "running" | "starting" | "paused";
  endpoint?: string;
  ingestedRuns: number;
  onRefresh: () => void;
}

function formatStatus(status: AppHeaderProps["status"]) {
  if (status === "running") return "Running";
  if (status === "starting") return "Starting";
  return "Paused";
}

export function AppHeader({ status, endpoint, ingestedRuns, onRefresh }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div>
        <h1>Monitoring Dashboard</h1>
        <p>LocalStack Control Plane &amp; Metrics</p>
      </div>

      <div className="app-header-right">
        <div className="header-status-block">
          <div className="status-row">
            <span className={`status-dot ${status}`} aria-hidden="true" />
            <span>LocalStack: {formatStatus(status)}</span>
          </div>
          <div className="service-info">{endpoint || "http://localhost:4566"}</div>
          <div className="service-info">Total Ingested Runs: {ingestedRuns.toLocaleString()}</div>
        </div>
        <button className="primary" onClick={onRefresh} aria-label="Refresh dashboard">
          Refresh
        </button>
      </div>
    </header>
  );
}
