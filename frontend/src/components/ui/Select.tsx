import type { SelectHTMLAttributes } from 'react';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Select Props
 *
 * 统一的下拉选择组件，支持标签、错误提示和辅助文本
 * Unified select component with label, error message, and helper text support
 */
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  /** 标签文本 */
  label?: string;
  /** 错误信息 */
  error?: string;
  /** 辅助文本 */
  helperText?: string;
  /** 选项列表 */
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  /** 输入框尺寸 */
  size?: 'sm' | 'md' | 'lg';
  /** 占位符选项 */
  placeholder?: string;
  /** 容器类名 */
  containerClassName?: string;
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      options,
      size = 'md',
      placeholder,
      containerClassName,
      id,
      ...props
    },
    ref
  ) => {
    const selectId = id || label?.toLowerCase().replace(/\s/g, '-');
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;

    const sizes = {
      sm: 'px-4 py-2.5 text-base min-h-[3rem]',
      md: 'px-5 py-3 text-base min-h-[3.25rem]',
      lg: 'px-6 py-4 text-lg min-h-[3.5rem]',
    };

    return (
      <div className={cn('w-full', containerClassName)}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-base font-semibold text-on-surface mb-2"
          >
            {label}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={
              error ? errorId : helperText ? helperId : undefined
            }
            className={cn(
              'w-full border rounded-2xl focus:outline-none focus:ring-2 focus:ring-offset-0 transition-all duration-200 bg-surface-container-lowest/90 text-on-surface disabled:bg-surface-container disabled:text-on-surface-variant appearance-none cursor-pointer',
              sizes[size],
              error
                ? 'border-error/50 focus:border-error focus:ring-error/20'
                : 'border-outline-variant/70 focus:border-primary focus:ring-primary/25',
              'pr-10', // Space for dropdown arrow
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>

          {/* Dropdown Arrow Icon */}
          <div className="absolute inset-y-0 right-0 flex items-center px-3 pointer-events-none">
            <svg
              className="w-5 h-5 text-on-surface-variant"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>

        {/* 错误信息 */}
        {error && (
          <p id={errorId} className="mt-2 text-base text-error flex items-center gap-1" role="alert">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
          </p>
        )}

        {/* 辅助文本 */}
        {helperText && !error && (
          <p id={helperId} className="mt-2 text-base text-on-surface-variant">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';

export { Select };
