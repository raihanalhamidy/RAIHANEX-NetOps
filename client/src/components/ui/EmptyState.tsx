import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: ReactNode;
  message: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, message, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-white/10 bg-surface-muted/50 px-4 py-8 text-center',
        className
      )}
    >
      {icon && (
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-surface-elevated text-zinc-400">
          {icon}
        </div>
      )}
      <p className="text-xs font-medium text-zinc-400">{message}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
