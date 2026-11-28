import { ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative inline-flex w-full items-center">
      <select
        className={cn(
          'h-10 w-full appearance-none rounded-lg border border-slate-800 bg-slate-950 py-2 pl-3 pr-9 text-base sm:text-sm text-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-500 disabled:opacity-50',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}
