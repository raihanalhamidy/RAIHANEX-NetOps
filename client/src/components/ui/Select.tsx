import { ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative inline-flex w-full items-center">
      <select
        className={cn(
          'h-10 w-full appearance-none rounded-lg border border-white/10 bg-surface-muted/90 py-2 pl-3 pr-9 text-base sm:text-sm text-zinc-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-soft focus-visible:border-accent/60 disabled:opacity-50',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-zinc-400"
        aria-hidden="true"
      />
    </div>
  );
}
