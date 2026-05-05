import { useMemo, useState, useEffect } from "react";
import { MonitoringPage } from "./pages/MonitoringPage";
import { ComparePage } from "./pages/ComparePage";
import { PlatformPage } from "./pages/PlatformPage";
import { ExecutionPage } from "./pages/ExecutionPage";
import { api } from "./api";
import { AppHeader } from "./components/AppHeader";
import "./styles.css";

type Tab = "monitoring" | "compare" | "execution" | "platform";
type Status = "running" | "starting" | "paused";

export default function App() {
  const [tab, setTab] = useState<Tab>("monitoring");
  const [lsStatus, setLsStatus] = useState<Status>("paused");
  const [lsEndpoint, setLsEndpoint] = useState("");
  const [ingestionCount, setIngestionCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await api.localstackHealth();
        if (cancelled) return;
        if (res.ok && res.health && res.health.services) {
          setLsStatus("running");
        } else {
          setLsStatus("starting");
        }
        setLsEndpoint(res.endpoint);
      } catch (_err) {
        if (cancelled) return;
        setLsStatus("paused");
      }
    };

    const fetchIngestionCount = async () => {
      try {
        const res = await api.runs(100);
        if (cancelled) return;
        setIngestionCount((res as { runs: unknown[] }).runs.length);
      } catch (_err) {
        if (cancelled) return;
        setIngestionCount(0);
      }
    };

    checkHealth();
    fetchIngestionCount();
    const interval = setInterval(() => {
      checkHealth();
      fetchIngestionCount();
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const view = useMemo(() => {
    switch (tab) {
      case "compare":
        return <ComparePage />;
      case "execution":
        return <ExecutionPage />;
      case "platform":
        return <PlatformPage />;
      default:
        return <MonitoringPage />;
    }
  }, [tab]);

  return (
    <div className="app-shell">
      <AppHeader
        status={lsStatus}
        endpoint={lsEndpoint}
        ingestedRuns={ingestionCount}
        onRefresh={() => window.location.reload()}
      />

      <nav className="tabs" aria-label="Primary navigation tabs">
        <button className={tab === "monitoring" ? "active" : ""} onClick={() => setTab("monitoring")}>
          Monitoring
        </button>
        <button className={tab === "compare" ? "active" : ""} onClick={() => setTab("compare")}>
          Compare Projects
        </button>
        <button className={tab === "execution" ? "active" : ""} onClick={() => setTab("execution")}>
          Execution
        </button>
        <button className={tab === "platform" ? "active" : ""} onClick={() => setTab("platform")}>
          Platform
        </button>
      </nav>

      <main>{view}</main>
    </div>
  );
}
