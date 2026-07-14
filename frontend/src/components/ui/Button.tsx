import type { ButtonHTMLAttributes } from 'react';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Button Props
 *
 * 统一的按钮组件，支持多种变体和尺寸
 * Unified button component with multiple variants and sizes
 */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 按钮变体 */
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  /** 按钮尺寸 */
  size?: 'sm' | 'md' | 'lg';
  /** 全宽按钮 */
  fullWidth?: boolean;
  /** 加载状态 */
  loading?: boolean;
  /** 图标 (左侧) */
  iconLeft?: React.ReactNode;
  /** 图标 (右侧) */
  iconRight?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      disabled,
      iconLeft,
      iconRight,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles = 'inline-flex items-center justify-center rounded-2xl font-bold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary/25 focus:ring-offset-2 focus:ring-offset-background active:scale-[0.99]';

    const variants = {
      primary: 'bg-primary text-on-primary shadow-soft hover:shadow-album',
      secondary: 'bg-secondary text-on-secondary shadow-soft hover:shadow-album',
      success: 'bg-secondary text-on-secondary shadow-soft hover:shadow-album',
      outline: 'border border-outline-variant bg-surface-container-lowest/80 text-on-surface hover:border-secondary hover:bg-secondary-container/30',
      ghost: 'text-on-surface-variant hover:bg-surface-container-low',
      danger: 'bg-error text-on-error shadow-soft hover:shadow-album',
    };

    const sizes = {
      sm: 'px-5 py-2.5 text-base min-h-[3rem]',
      md: 'px-6 py-3 text-base min-h-[3.25rem]',
      lg: 'px-8 py-4 text-lg min-h-[3.5rem]',
    };

    const spinner = (
      <svg
        className="animate-spin -ml-1 mr-2 h-4 w-4"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    );

    return (
      <button
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          loading && 'cursor-wait',
          className
        )}
        disabled={disabled || loading}
        {...props}
      >
        {loading && spinner}
        {!loading && iconLeft && <span className="mr-2">{iconLeft}</span>}
        {children}
        {!loading && iconRight && <span className="ml-2">{iconRight}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };
