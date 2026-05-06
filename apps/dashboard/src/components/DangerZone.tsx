import type { ReactNode } from "react";

interface DangerZoneProps {
  children: ReactNode;
}

export function DangerZone({ children }: DangerZoneProps) {
  return <section className="danger-zone">{children}</section>;
}
