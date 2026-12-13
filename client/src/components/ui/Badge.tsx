import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate' | 'crimson';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  emerald: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
  amber: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
  rose: 'border-rose-500/30 bg-rose-500/15 text-rose-400',
  sky: 'border-accent/35 bg-accent/15 text-accent-soft',
  violet: 'border-violet-500/30 bg-violet-500/15 text-violet-400',
  slate: 'border-white/10 bg-white/[0.06] text-zinc-300',
  crimson: 'border-accent/35 bg-accent/15 text-accent-soft',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'slate', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
