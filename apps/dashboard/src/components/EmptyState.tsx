interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="empty-state" role="status">
      <p className="empty-state-title">{title}</p>
      <p className="empty-state-description">{description}</p>
      {actionLabel && onAction ? (
        <button className="primary" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
