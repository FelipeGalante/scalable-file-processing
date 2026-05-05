import type { ReactNode } from "react";

interface PageToolbarProps {
  children?: ReactNode;
  actions?: ReactNode;
}

export function PageToolbar({ children, actions }: PageToolbarProps) {
  return (
    <div className="page-toolbar" role="region" aria-label="Page toolbar">
      <div className="page-toolbar-main">{children}</div>
      {actions ? <div className="page-toolbar-actions">{actions}</div> : null}
    </div>
  );
}
