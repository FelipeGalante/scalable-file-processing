import type { ReactNode } from "react";

interface SectionCardProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SectionCard({ title, actions, children, className }: SectionCardProps) {
  return (
    <section className={`section-card${className ? ` ${className}` : ""}`}>
      <header className="section-card-header">
        <h3>{title}</h3>
        {actions ? <div className="section-card-actions">{actions}</div> : null}
      </header>
      <div className="section-card-content">{children}</div>
    </section>
  );
}
