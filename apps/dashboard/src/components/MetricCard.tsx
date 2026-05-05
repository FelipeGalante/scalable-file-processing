import type { ReactNode } from "react";

interface MetricCardProps {
  label: string;
  value: ReactNode;
  subtext?: ReactNode;
  trend?: ReactNode;
  status?: ReactNode;
  icon?: ReactNode;
}

export function MetricCard({ label, value, subtext, trend, status, icon }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-layout">
        {icon ? <div className="metric-icon">{icon}</div> : null}
        <div className="metric-main">
          <p className="metric-label">{label}</p>
          <div className="metric-value-row">
            {status}
            <p className="metric-value">{value}</p>
          </div>
          {subtext ? <p className="metric-subtext">{subtext}</p> : null}
          {trend ? <p className="metric-trend">{trend}</p> : null}
        </div>
      </div>
    </article>
  );
}
