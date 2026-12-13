import { AlertCircle, FlaskConical, Lock, Radio, Server } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { formatSyncDateTime } from '@/components/settings/settingsHelpers';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import type { LiveSyncSummary } from '@/types/netops';

interface NetworkModeCardProps {
  activeMode: 'LIVE' | 'SIMULATION';
  isChangingMode: boolean;
  lastSyncedAt?: string | null;
  lastSyncSummary?: LiveSyncSummary | null;
  lastSyncError?: string | null;
  onSelectMode: (mode: 'LIVE' | 'SIMULATION') => void;
}

export function NetworkModeCard({
  activeMode,
  isChangingMode,
  lastSyncedAt,
  lastSyncSummary,
  lastSyncError,
  onSelectMode,
}: NetworkModeCardProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isModeDisabled = isChangingMode || !isAdmin;
  const isLive = activeMode === 'LIVE';

  return (
    <SurfaceCard
      title={
        <span className="inline-flex items-center gap-2">
          <Server className="h-4 w-4 text-accent-soft" aria-hidden="true" />
          Mode Operasi Jaringan
        </span>
      }
      actions={
        <div className="flex items-center gap-2">
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              <Lock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
              Khusus Admin
            </span>
          )}
          <StatusPill
            label={activeMode}
            tone={isLive ? 'emerald' : 'amber'}
            pulse={isLive}
          />
        </div>
      }
      bodyClassName="space-y-4"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <button
          type="button"
          disabled={isModeDisabled}
          title={!isAdmin ? 'Khusus Admin' : undefined}
          onClick={() => {
            if (isAdmin) onSelectMode('LIVE');
          }}
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60',
            isLive
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-white/[0.08] bg-surface-muted/75 hover:border-white/15 hover:bg-surface-elevated/70'
          )}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Radio
                className={cn('h-4 w-4', isLive ? 'text-emerald-400' : 'text-zinc-400')}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-zinc-100">
                Mode LIVE (MikroTik + GenieACS)
              </span>
            </div>
            <div className="font-mono text-xs text-zinc-400">
              Auto-import PPP secrets & sync telemetri 30s
            </div>
          </div>
          {isLive && (
            <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              AKTIF
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={isModeDisabled}
          title={!isAdmin ? 'Khusus Admin' : undefined}
          onClick={() => {
            if (isAdmin) onSelectMode('SIMULATION');
          }}
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60',
            !isLive
              ? 'border-amber-500/50 bg-amber-500/10'
              : 'border-white/[0.08] bg-surface-muted/75 hover:border-white/15 hover:bg-surface-elevated/70'
          )}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FlaskConical
                className={cn('h-4 w-4', !isLive ? 'text-amber-400' : 'text-zinc-400')}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-zinc-100">
                Mode Simulasi (Fallback)
              </span>
            </div>
            <div className="font-mono text-xs text-zinc-400">
              Simulator skenario lokal pada PostgreSQL
            </div>
          </div>
          {!isLive && (
            <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
              AKTIF
            </span>
          )}
        </button>
      </div>

      <div className="rounded-lg border border-white/[0.07] bg-surface-muted/80 p-3.5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-zinc-400">Last Synced</span>
          <span className="font-mono tabular-nums text-zinc-100">
            {formatSyncDateTime(lastSyncedAt)}
          </span>
        </div>

        {lastSyncSummary && (
          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-2.5 sm:grid-cols-5">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Total
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {lastSyncSummary.totalCustomers}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Baru
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-400">
                {lastSyncSummary.importedCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Update
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-accent-soft">
                {lastSyncSummary.updatedCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                PPPoE
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {lastSyncSummary.activePppoeCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                ONT
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {lastSyncSummary.genieacsOntCount}
              </div>
            </div>
          </div>
        )}
      </div>

      {lastSyncError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>Sync terakhir gagal: {lastSyncError}</span>
        </div>
      )}
    </SurfaceCard>
  );
}
