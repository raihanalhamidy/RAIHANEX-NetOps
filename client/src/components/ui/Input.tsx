import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const baseControlClass =
  'w-full rounded-lg border border-white/10 bg-surface-muted/90 px-3 py-2 text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-soft focus-visible:border-accent/60 disabled:opacity-50';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-10', baseControlClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('min-h-[84px] resize-y', baseControlClass, className)} {...props} />;
}
