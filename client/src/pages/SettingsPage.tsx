import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Radio,
  RefreshCw,
  Router,
  Server,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

function deriveGenieacsUiUrl(nbiUrl?: string): string {
  if (!nbiUrl) return 'http://192.168.33.20:3000';
  try {
    const parsed = new URL(nbiUrl);
    return `${parsed.protocol}//${parsed.hostname}:3000`;
  } catch {
    return 'http://192.168.33.20:3000';
  }
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Belum pernah';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}

export function SettingsPage() {
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: netopsApi.getSystemStatus,
    refetchInterval: 30_000,
  });

  const invalidateSystemQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['health'] });
    void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const modeMutation = useMutation({
    mutationFn: (mode: 'LIVE' | 'SIMULATION') => netopsApi.setSystemMode(mode),
    onSuccess: (res) => {
      if (res.networkMode === 'LIVE') {
        if (res.syncError) {
          toast.warning(`Mode diubah ke LIVE, namun sync awal gagal: ${res.syncError}`);
        } else if (res.syncSummary) {
          toast.success(
            `Mode LIVE aktif. ${res.syncSummary.totalCustomers} pelanggan tersinkronisasi (${res.syncSummary.importedCount} baru).`
          );
        } else {
          toast.success('Mode operasi diubah ke LIVE.');
        }
      } else {
        toast.success('Mode operasi dialihkan ke SIMULATION (Fallback).');
      }
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah mode operasi.');
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: netopsApi.testSystemConnection,
    onSuccess: (res) => {
      if (res.allConnected) {
        toast.success(
          `Koneksi berhasil — MikroTik (${res.mikrotik.latencyMs} ms) & GenieACS (${res.genieacs.latencyMs} ms).`
        );
      } else {
        toast.error('Sebagian perangkat lab tidak merespons. Periksa detail kartu status.');
      }
      void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Uji koneksi gagal.');
    },
  });

  const syncMutation = useMutation({
    mutationFn: netopsApi.triggerLiveSync,
    onSuccess: (summary) => {
      toast.success(
        `Sync selesai: ${summary.totalCustomers} pelanggan (${summary.importedCount} baru, ${summary.updatedCount} diperbarui).`
      );
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Sinkronisasi LIVE gagal.');
    },
  });

  const data = statusQuery.data;
  const activeMode = data?.networkMode ?? 'SIMULATION';
  const mikrotik = testConnectionMutation.data?.mikrotik ?? data?.mikrotik;
  const genieacs = testConnectionMutation.data?.genieacs ?? data?.genieacs;
  const genieacsUiUrl = deriveGenieacsUiUrl(genieacs?.nbiUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            Integrasi & Sistem
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => testConnectionMutation.mutate()}
            disabled={testConnectionMutation.isPending || statusQuery.isLoading}
          >
            <Activity
              className={cn('h-4 w-4', testConnectionMutation.isPending && 'animate-pulse')}
              aria-hidden="true"
            />
            {testConnectionMutation.isPending ? 'Menguji...' : 'Test Connection'}
          </Button>

          <Button
            variant="primary"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || statusQuery.isLoading}
          >
            <RefreshCw
              className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')}
              aria-hidden="true"
            />
            {syncMutation.isPending ? 'Menyinkronkan...' : 'Sync & Import Sekarang'}
          </Button>
        </div>
      </div>

      {/* Kontrol Mode Operasi */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Mode Operasi Jaringan
          </CardTitle>
          <Badge variant={activeMode === 'LIVE' ? 'emerald' : 'amber'}>
            {activeMode === 'LIVE' && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            )}
            {activeMode}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <button
              type="button"
              disabled={modeMutation.isPending}
              onClick={() => {
                if (activeMode !== 'LIVE') modeMutation.mutate('LIVE');
              }}
              className={cn(
                'flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed',
                activeMode === 'LIVE'
                  ? 'border-emerald-500/50 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
              )}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Radio
                    className={cn(
                      'h-4 w-4',
                      activeMode === 'LIVE' ? 'text-emerald-400' : 'text-slate-400'
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-slate-100">
                    Mode LIVE (MikroTik + GenieACS)
                  </span>
                </div>
                <div className="font-mono text-xs text-slate-400">
                  Auto-import PPP secrets & sync telemetri setiap 30 detik
                </div>
              </div>
              {activeMode === 'LIVE' && <Badge variant="emerald">Aktif</Badge>}
            </button>

            <button
              type="button"
              disabled={modeMutation.isPending}
              onClick={() => {
                if (activeMode !== 'SIMULATION') modeMutation.mutate('SIMULATION');
              }}
              className={cn(
                'flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed',
                activeMode === 'SIMULATION'
                  ? 'border-amber-500/50 bg-amber-500/10'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
              )}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FlaskConical
                    className={cn(
                      'h-4 w-4',
                      activeMode === 'SIMULATION' ? 'text-amber-400' : 'text-slate-400'
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-slate-100">
                    Mode Simulasi (Fallback)
                  </span>
                </div>
                <div className="font-mono text-xs text-slate-400">
                  Gunakan simulator skenario lokal pada database PostgreSQL
                </div>
              </div>
              {activeMode === 'SIMULATION' && <Badge variant="amber">Aktif</Badge>}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="text-slate-400">Last Synced:</span>
              <span className="font-mono text-slate-100">
                {formatDateTime(data?.lastSyncedAt)}
              </span>
            </div>

            {data?.lastSyncSummary && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                <Badge variant="slate">Total: {data.lastSyncSummary.totalCustomers}</Badge>
                <Badge variant="emerald">Baru: {data.lastSyncSummary.importedCount}</Badge>
                <Badge variant="sky">Update: {data.lastSyncSummary.updatedCount}</Badge>
                <Badge variant="slate">PPPoE Aktif: {data.lastSyncSummary.activePppoeCount}</Badge>
                <Badge variant="slate">ONT: {data.lastSyncSummary.genieacsOntCount}</Badge>
              </div>
            )}
          </div>

          {data?.lastSyncError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>Sync terakhir gagal: {data.lastSyncError}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Kartu Status Infrastruktur (Grid 2 Kolom) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Kartu 1: MikroTik RouterOS v7 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Router className="h-4 w-4 text-sky-400" aria-hidden="true" />
              MikroTik RouterOS v7
            </CardTitle>
            {statusQuery.isLoading ? (
              <Skeleton className="h-5 w-24" />
            ) : mikrotik?.connected ? (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Connected
              </Badge>
            ) : (
              <Badge variant="rose">
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                Error
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {statusQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                  <div>
                    <dt className="text-slate-400">Host REST API</dt>
                    <dd className="mt-1 font-mono text-slate-100 break-all">
                      {mikrotik?.host ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Latency</dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-100">
                      {mikrotik ? `${mikrotik.latencyMs} ms` : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Versi RouterOS</dt>
                    <dd className="mt-1 font-mono text-slate-100">
                      {mikrotik?.version ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Uptime Router</dt>
                    <dd className="mt-1 font-mono text-slate-100">
                      {mikrotik?.uptime ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">PPP Secrets</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-sky-400">
                      {mikrotik?.secretsCount ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Active Sessions</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-400">
                      {mikrotik?.activeCount ?? 0}
                    </dd>
                  </div>
                </dl>

                {mikrotik?.error && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {mikrotik.error}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Kartu 2: GenieACS TR-069 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wifi className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              GenieACS TR-069
            </CardTitle>
            {statusQuery.isLoading ? (
              <Skeleton className="h-5 w-24" />
            ) : genieacs?.connected ? (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Connected
              </Badge>
            ) : (
              <Badge variant="rose">
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                Error
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {statusQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                  <div className="col-span-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-slate-800/70 pb-2.5">
                    <div className="min-w-0">
                      <dt className="text-slate-400">NBI URL</dt>
                      <dd className="mt-1 font-mono text-xs tabular-nums text-slate-100 whitespace-nowrap overflow-x-auto">
                        {genieacs?.nbiUrl ?? '-'}
                      </dd>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <dt className="text-slate-400">Latency</dt>
                      <dd className="mt-1 font-mono text-xs tabular-nums text-slate-100 whitespace-nowrap">
                        {genieacs ? `${genieacs.latencyMs} ms` : '-'}
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="text-slate-400">ONT Terdaftar</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-400">
                      {genieacs?.devicesCount ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-end sm:justify-end">
                    <a
                      href={genieacsUiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap"
                    >
                      Buka GenieACS UI
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </dl>

                {genieacs?.error && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {genieacs.error}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
