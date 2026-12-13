import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SurfaceCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  variant?: 'solid' | 'glass';
  noPadding?: boolean;
  headerClassName?: string;
  bodyClassName?: string;
}

export function SurfaceCard({
  title,
  subtitle,
  actions,
  variant = 'solid',
  noPadding = false,
  headerClassName,
  bodyClassName,
  className,
  children,
  ...props
}: SurfaceCardProps) {
  const hasHeader = Boolean(title || subtitle || actions);

  return (
    <section
      className={cn(
        'rounded-xl text-zinc-100',
        variant === 'glass' ? 'glass-panel' : 'surface-solid',
        className
      )}
      {...props}
    >
      {hasHeader && (
        <header
          className={cn(
            'flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3',
            headerClassName
          )}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-zinc-400">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(!noPadding && 'p-4', bodyClassName)}>{children}</div>
    </section>
  );
}
