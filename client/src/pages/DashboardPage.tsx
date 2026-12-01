import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Gauge,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { ScenarioBadge } from '@/components/netops/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import { formatRxPower } from '@/lib/utils';
import { ACTION_LABELS } from '@/types/netops';

const SCENARIO_COLORS: Record<string, string> = {
  normal: '#10b981',
  isolated: '#f59e0b',
  pppoe_stuck: '#f43f5e',
  ont_hang: '#f59e0b',
  high_attenuation: '#f43f5e',
  los: '#e11d48',
  dying_gasp: '#fbbf24',
  bandwidth_full: '#f59e0b',
  offline: '#94a3b8',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: netopsApi.getDashboardSummary,
    refetchInterval: 15_000,
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: () => netopsApi.getAlerts('all'),
    refetchInterval: 15_000,
  });

  const customersQuery = useQuery({
    queryKey: ['customers', { search: '', scenario: '', billingStatus: '' }],
    queryFn: () => netopsApi.getCustomers(),
    refetchInterval: 15_000,
  });

  const pendingActionsQuery = useQuery({
    queryKey: ['actions', 'pending'],
    queryFn: () => netopsApi.getActions('pending'),
    refetchInterval: 15_000,
  });

  const invalidateDashboard = () => {
    void queryClient.invalidateQueries({ queryKey: ['actions'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
  };

  const approveMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.approveAction(actionId),
    onSuccess: () => {
      toast.success('Aksi AI disetujui dan berhasil dieksekusi.');
      invalidateDashboard();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menyetujui aksi.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.rejectAction(actionId),
    onSuccess: () => {
      toast.success('Usulan aksi AI ditolak dan dicatat ke audit log.');
      invalidateDashboard();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menolak aksi.');
    },
  });

  const kpi = summaryQuery.data?.kpi;
  const scenarioChartData = summaryQuery.data?.distributions.scenario ?? [];
  const topTrafficData = [...(customersQuery.data ?? [])]
    .sort((a, b) => b.networkState.currentTrafficMbps - a.networkState.currentTrafficMbps)
    .slice(0, 6)
    .map((c) => ({
      name: c.fullName.split(' ')[0],
      fullName: c.fullName,
      traffic: c.networkState.currentTrafficMbps,
      capacity: c.package.speedMbps,
    }));

  const alerts = alertsQuery.data ?? [];
  const pendingActions = pendingActionsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            Dashboard Operasional FTTH
          </h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => invalidateDashboard()}
          disabled={summaryQuery.isFetching}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${summaryQuery.isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Baris 1: 4 KPI Cards */}
      <section aria-label="Ringkasan KPI" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-8 w-20" />
              <Skeleton className="mt-2 h-3 w-32" />
            </Card>
          ))
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Total Pelanggan
                </CardTitle>
                <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <div className="font-mono text-3xl font-bold tabular-nums text-slate-100">
                  {kpi?.totalCustomers ?? 0}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  PPPoE aktif:{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    {kpi?.onlinePppoeCount ?? 0}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Online Normal
                </CardTitle>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <div className="font-mono text-3xl font-bold tabular-nums text-emerald-400">
                  {kpi?.onlineNormalCount ?? 0}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Tiket terbuka:{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    {kpi?.openTicketsCount ?? 0}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Alert Aktif
                </CardTitle>
                <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <div className="font-mono text-3xl font-bold tabular-nums text-amber-400">
                  {kpi?.alertCount ?? 0}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Kritis:{' '}
                  <span className="font-mono font-semibold tabular-nums text-rose-400">
                    {kpi?.criticalAlertCount ?? 0}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Utilisasi Trafik
                </CardTitle>
                <Gauge className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <div className="font-mono text-2xl font-bold tabular-nums text-sky-400">
                  {kpi?.totalTrafficMbps ?? 0}{' '}
                  <span className="text-sm font-normal text-slate-400">
                    / {kpi?.totalCapacityMbps ?? 0} Mbps
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Rata-rata beban:{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    {kpi?.avgUtilizationPct ?? 0}%
                  </span>
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      {/* Baris 2: Grid 2 Kolom (Alert Aktif & Grafik Recharts) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Alert Aktif */}
        <Card className="lg:col-span-6 flex flex-col">
          <CardHeader className="border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
              <CardTitle>Alert Aktif</CardTitle>
            </div>
            <Badge variant={alerts.length > 0 ? 'rose' : 'emerald'} className="font-mono tabular-nums">
              {alerts.length} Anomali
            </Badge>
          </CardHeader>
          <CardContent className="flex-1 p-4 space-y-3 max-h-[420px] overflow-y-auto">
            {alertsQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
            ) : alerts.length === 0 ? (
              <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-400">
                Semua pelanggan dalam kondisi normal.
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.customerId}
                  className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-100">{alert.fullName}</span>
                      <ScenarioBadge scenario={alert.scenarioTag} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      <span className="font-mono tabular-nums">{alert.ontSn}</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        Rx: {formatRxPower(alert.rxPowerDbm)}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        RAM: {alert.ontRamUsagePct}%
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {alert.currentTrafficMbps.toFixed(1)}/{alert.speedMbps} Mbps
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{alert.issueTitle}</p>
                  </div>

                  <Button
                    size="sm"
                    variant="primary"
                    className="shrink-0"
                    onClick={() => {
                      const prompt = `Tolong analisa gangguan pelanggan ${alert.fullName} (${alert.pppoeUsername})`;
                      navigate(
                        `/copilot?customerId=${encodeURIComponent(alert.customerId)}&autoPrompt=${encodeURIComponent(prompt)}`
                      );
                    }}
                  >
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    Analisa AI
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Grafik Recharts */}
        <Card className="lg:col-span-6 flex flex-col">
          <CardHeader className="border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <CardTitle>Distribusi Status & Top Trafik Pelanggan</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-5">
            {summaryQuery.isLoading || customersQuery.isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-44 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : (
              <>
                <div>
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                    Distribusi Kondisi Jaringan
                  </h3>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={scenarioChartData}
                        margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#94a3b8', fontSize: 11 }}
                          axisLine={{ stroke: '#334155' }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: '#94a3b8', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '0.5rem',
                            color: '#f1f5f9',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Pelanggan" radius={[4, 4, 0, 0]}>
                          {scenarioChartData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={SCENARIO_COLORS[entry.name] ?? '#0ea5e9'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="border-t border-slate-800/80 pt-4">
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                    Top Pemakaian Trafik (Mbps)
                  </h3>
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topTrafficData}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fill: '#94a3b8', fontSize: 11 }}
                          axisLine={{ stroke: '#334155' }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={70}
                          tick={{ fill: '#cbd5e1', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '0.5rem',
                            color: '#f1f5f9',
                            fontSize: '12px',
                          }}
                          formatter={(value: number) => [`${value} Mbps`, 'Trafik']}
                        />
                        <Bar dataKey="traffic" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Baris 3: Pending AI Actions */}
      <section aria-label="Pending AI Actions">
        <Card>
          <CardHeader className="border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <CardTitle>Persetujuan Aksi AI (Human-in-the-Loop)</CardTitle>
            </div>
            <Badge variant={pendingActions.length > 0 ? 'sky' : 'slate'} className="font-mono tabular-nums">
              {pendingActions.length} Pending
            </Badge>
          </CardHeader>
          <CardContent className="p-4">
            {pendingActionsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : pendingActions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 py-8 text-center text-sm text-slate-400">
                Belum ada usulan aksi AI yang menunggu persetujuan.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingActions.map((action) => {
                  const isBusy =
                    (approveMutation.isPending && approveMutation.variables === action.id) ||
                    (rejectMutation.isPending && rejectMutation.variables === action.id);

                  return (
                    <div
                      key={action.id}
                      className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="sky">{ACTION_LABELS[action.actionType]}</Badge>
                          <span className="font-medium text-slate-100">
                            {action.customer.fullName}
                          </span>
                          <span className="font-mono text-xs text-slate-400">
                            {action.customer.ontSn}
                          </span>
                        </div>
                        <p className="text-sm text-slate-300">{action.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={isBusy}
                          onClick={() => approveMutation.mutate(action.id)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={isBusy}
                          onClick={() => rejectMutation.mutate(action.id)}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
