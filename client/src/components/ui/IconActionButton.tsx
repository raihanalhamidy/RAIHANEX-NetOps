import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type IconActionVariant = 'ghost' | 'primary' | 'danger';

const VARIANT_CLASSES: Record<IconActionVariant, string> = {
  ghost:
    'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-slate-100',
  primary:
    'border-sky-500/30 bg-sky-500/15 text-sky-400 hover:border-sky-500/50 hover:bg-sky-500/25 hover:text-sky-300',
  danger:
    'border-rose-500/30 bg-rose-500/15 text-rose-400 hover:border-rose-500/50 hover:bg-rose-500/25 hover:text-rose-300',
};

interface IconActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode;
  label: string;
  variant?: IconActionVariant;
  tooltipAlign?: 'center' | 'right';
}

export function IconActionButton({
  icon,
  label,
  variant = 'ghost',
  tooltipAlign = 'center',
  type = 'button',
  className,
  ...props
}: IconActionButtonProps) {
  return (
    <span className="group/tip relative inline-flex">
      <button
        type={type}
        aria-label={label}
        title={label}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500',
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
          'pointer-events-none absolute bottom-full z-40 mb-1.5 whitespace-nowrap rounded-md border border-slate-700/90 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100 opacity-0 shadow-md transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100',
          tooltipAlign === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        )}
      >
        {label}
      </span>
    </span>
  );
}
