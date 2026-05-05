interface StatusChipProps {
  status: string;
}

function normalize(status: string) {
  const value = status.toLowerCase();
  if (["passed", "success", "running", "ready", "available", "seeded"].includes(value)) return "success";
  if (["failed", "error", "disabled", "paused"].includes(value)) return "danger";
  if (["starting", "pending"].includes(value)) return "warning";
  return "neutral";
}

export function StatusChip({ status }: StatusChipProps) {
  const tone = normalize(status);
  return (
    <span className={`status-chip ${tone}`}>
      <span className="status-chip-dot" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
