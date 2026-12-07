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
          <Server className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Mode Operasi Jaringan
        </span>
      }
      actions={
        <div className="flex items-center gap-2">
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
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
              : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
          )}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Radio
                className={cn('h-4 w-4', isLive ? 'text-emerald-400' : 'text-slate-400')}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-slate-100">
                Mode LIVE (MikroTik + GenieACS)
              </span>
            </div>
            <div className="font-mono text-xs text-slate-400">
              Auto-import PPP secrets & sync telemetri 30s
            </div>
          </div>
          {isLive && <StatusPill label="AKTIF" tone="emerald" />}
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
              : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
          )}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FlaskConical
                className={cn('h-4 w-4', !isLive ? 'text-amber-400' : 'text-slate-400')}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-slate-100">
                Mode Simulasi (Fallback)
              </span>
            </div>
            <div className="font-mono text-xs text-slate-400">
              Simulator skenario lokal pada PostgreSQL
            </div>
          </div>
          {!isLive && <StatusPill label="AKTIF" tone="amber" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="text-slate-400">Last Synced:</span>
          <span className="font-mono tabular-nums text-slate-100">
            {formatSyncDateTime(lastSyncedAt)}
          </span>
        </div>

        {lastSyncSummary && (
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
            <StatusPill label={`TOTAL ${lastSyncSummary.totalCustomers}`} tone="slate" />
            <StatusPill label={`BARU ${lastSyncSummary.importedCount}`} tone="emerald" />
            <StatusPill label={`UPDATE ${lastSyncSummary.updatedCount}`} tone="sky" />
            <StatusPill label={`PPPOE ${lastSyncSummary.activePppoeCount}`} tone="slate" />
            <StatusPill label={`ONT ${lastSyncSummary.genieacsOntCount}`} tone="slate" />
          </div>
        )}
      </div>

      {lastSyncError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>Sync terakhir gagal: {lastSyncError}</span>
        </div>
      )}
    </SurfaceCard>
  );
}
