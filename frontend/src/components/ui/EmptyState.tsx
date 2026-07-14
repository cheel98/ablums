interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ icon = '📭', title, description, action }: EmptyStateProps) {
  return (
    <div className="card text-center py-12">
      <div className="text-6xl mb-5">{icon}</div>
      <h3 className="text-2xl font-bold text-on-surface mb-3">{title}</h3>
      <p className="text-lg text-on-surface-variant mb-7">{description}</p>
      {action && (
        <button onClick={action.onClick} className="btn-primary">
          {action.label}
        </button>
      )}
    </div>
  );
}
