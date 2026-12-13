import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatRelativeSeconds } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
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
  const { locale, t } = useI18n();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!lastSyncedAt) return;
    const timer = window.setInterval(() => {
      setTick((t) => (t + 1) % 1000);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [lastSyncedAt]);

  const relativeLabel = lastSyncedAt
    ? t('noc.sync.synced', { time: formatRelativeSeconds(lastSyncedAt, locale) })
    : t('noc.sync.notSynced');

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-surface-muted/85 px-2.5 py-1 text-xs text-zinc-300',
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          lastSyncedAt ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
        )}
        aria-hidden="true"
      />
      <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
        {isSyncing ? t('noc.sync.syncing') : relativeLabel}
      </span>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isSyncing}
          aria-label={t('noc.sync.refreshAria')}
          title={t('noc.sync.refreshAria')}
          className="ml-0.5 rounded-full p-0.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-accent-soft focus-visible:outline-2 focus-visible:outline-accent-soft disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={cn('h-3 w-3', isSyncing && 'animate-spin text-accent-soft')}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
}
