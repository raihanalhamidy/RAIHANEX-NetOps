import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type IconActionVariant = 'ghost' | 'primary' | 'danger' | 'success';

const VARIANT_CLASSES: Record<IconActionVariant, string> = {
  ghost:
    'border-white/10 bg-surface-elevated/80 text-zinc-300 hover:border-white/20 hover:bg-white/10 hover:text-zinc-100',
  primary:
    'border-accent/35 bg-accent/15 text-accent-soft hover:border-accent/55 hover:bg-accent/25 hover:text-white',
  danger:
    'border-rose-500/35 bg-rose-500/12 text-rose-300 hover:border-rose-500/50 hover:bg-rose-500/22 hover:text-rose-200',
  success:
    'border-emerald-500/30 bg-emerald-500/12 text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/22 hover:text-emerald-300',
};

interface IconActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode;
  label: string;
  variant?: IconActionVariant;
  tooltipAlign?: 'center' | 'right';
  tooltipSide?: 'top' | 'bottom';
}

export function IconActionButton({
  icon,
  label,
  variant = 'ghost',
  tooltipAlign = 'center',
  tooltipSide = 'top',
  type = 'button',
  className,
  ...props
}: IconActionButtonProps) {
  return (
    <span className="group/tip relative inline-flex">
      <button
        type={type}
        aria-label={label}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-soft',
          VARIANT_CLASSES[variant],
          className
        )}
        {...props}
      >
        {icon}
      </button>
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-40 whitespace-nowrap rounded-md border border-white/12 bg-surface-elevated px-2 py-1 text-[11px] font-medium text-zinc-100 opacity-0 shadow-lg transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100',
          tooltipSide === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
          tooltipAlign === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        )}
      >
        {label}
      </span>
    </span>
  );
}
