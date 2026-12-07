import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatRelativeSeconds } from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';

interface LiveSyncPillProps {
  lastSyncedAt: string | null | undefined;
  isSyncing?: boolean;
  onRefresh?: () => void;
  className?: string;
}

export function LiveSyncPill({
  lastSyncedAt,
  isSyncing = false,
  onRefresh,
  className,
}: LiveSyncPillProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!lastSyncedAt) return;
    const timer = window.setInterval(() => {
      setTick((t) => (t + 1) % 1000);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [lastSyncedAt]);

  const relativeLabel = lastSyncedAt ? `Synced ${formatRelativeSeconds(lastSyncedAt)}` : 'Belum sync';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-300',
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          lastSyncedAt ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
        )}
        aria-hidden="true"
      />
      <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
        {isSyncing ? 'Syncing...' : relativeLabel}
      </span>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isSyncing}
          aria-label="Sinkronkan sekarang"
          title="Sinkronkan sekarang"
          className="ml-0.5 rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={cn('h-3 w-3', isSyncing && 'animate-spin text-sky-400')}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
