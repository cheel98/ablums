import type { HTMLAttributes } from 'react';
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Card Props
 *
 * 统一的卡片组件，支持多种变体和交互效果
 * Unified card component with multiple variants and interactive effects
 */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 卡片变体 */
  variant?: 'default' | 'gradient' | 'glass' | 'elevated' | 'bordered';
  /** 悬停效果 */
  hover?: boolean;
  /** 可点击状态 */
  clickable?: boolean;
}

const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', hover = false, clickable = false, children, ...props }, ref) => {
    const baseStyles = 'rounded-3xl p-6 transition-all duration-300 sm:p-8';

    const variants = {
      default: 'bg-surface-container-lowest/85 border border-outline-variant/50 shadow-soft',
      gradient: 'bg-gradient-to-br from-surface-container-lowest to-primary-container/70 border border-primary/10 shadow-album',
      glass: 'bg-surface-container-lowest/75 border border-outline-variant/40 shadow-soft',
      elevated: 'bg-surface-container-lowest/90 border border-outline-variant/50 shadow-album',
      bordered: 'bg-surface-container-lowest/80 border border-outline-variant/70',
    };

    const hoverStyles = hover
      ? 'hover:shadow-album hover:-translate-y-0.5 cursor-pointer'
      : '';

    const clickableStyles = clickable
      ? 'cursor-pointer active:scale-[0.99]'
      : '';

    return (
      <div
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          hoverStyles,
          clickableStyles,
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

/**
 * Card.Header
 *
 * 卡片头部组件
 */
export const CardHeader = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 mb-4', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

/**
 * Card.Title
 *
 * 卡片标题组件
 */
export const CardTitle = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn('text-xl font-semibold text-on-surface', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

/**
 * Card.Description
 *
 * 卡片描述组件
 */
export const CardDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-base text-on-surface-variant', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

/**
 * Card.Content
 *
 * 卡片内容组件
 */
export const CardContent = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('', className)} {...props} />
));
CardContent.displayName = 'CardContent';

/**
 * Card.Footer
 *
 * 卡片底部组件
 */
export const CardFooter = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center mt-5 pt-5 border-t border-outline-variant/50', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card };
