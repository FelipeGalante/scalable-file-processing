import type { ReactNode } from "react";
import { SectionCard } from "./SectionCard";

interface TerminalPanelProps {
  title: string;
  output: string;
  controls?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  wrapLines?: boolean;
}

export function TerminalPanel({
  title,
  output,
  controls,
  emptyTitle = "No output yet",
  emptyDescription = "Run an action to see output.",
  wrapLines = false,
}: TerminalPanelProps) {
  return (
    <SectionCard title={title} actions={controls}>
      <div className={`terminal-panel ${wrapLines ? "wrap" : ""}`}>
        {output ? (
          <pre>{output}</pre>
        ) : (
          <div className="terminal-empty" role="status">
            <p className="terminal-empty-title">{emptyTitle}</p>
            <p className="terminal-empty-description">{emptyDescription}</p>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
