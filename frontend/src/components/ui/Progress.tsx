import { cn } from '@/lib/utils';

export interface ProgressProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  className?: string;
}

export function Progress({
  value,
  max = 100,
  size = 'md',
  showLabel = false,
  color = 'primary',
  className,
}: ProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  const sizes = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3',
  };

  const colors = {
    primary: 'bg-primary',
    secondary: 'bg-secondary',
    success: 'bg-secondary',
    warning: 'bg-tertiary',
    danger: 'bg-error',
  };

  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center justify-between mb-1">
        {showLabel && (
          <span className="text-base font-semibold text-on-surface">
            {percentage.toFixed(0)}%
          </span>
        )}
      </div>
      <div className={cn('w-full bg-surface-container-high rounded-full overflow-hidden', sizes[size])}>
        <div
          className={cn(
            'transition-all duration-300 ease-out rounded-full',
            colors[color],
            sizes[size]
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
