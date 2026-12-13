import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md' | 'icon';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white hover:bg-accent-hover border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] font-semibold',
  secondary: 'bg-surface-elevated text-zinc-100 hover:bg-white/10 border border-white/10',
  outline: 'border border-white/12 bg-transparent text-zinc-200 hover:bg-white/[0.06]',
  ghost: 'bg-transparent text-zinc-300 hover:bg-white/[0.06] hover:text-zinc-100',
  danger: 'bg-rose-500/12 text-rose-300 border border-rose-500/35 hover:bg-rose-500/22',
  success: 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/22',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-lg',
  icon: 'h-9 w-9 rounded-lg p-0',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-soft',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    />
  );
}
