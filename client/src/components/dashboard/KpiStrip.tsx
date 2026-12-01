import { Activity, AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import type { DashboardSummary } from '@/types/netops';

interface KpiStripProps {
  kpi?: DashboardSummary['kpi'];
  isLoading: boolean;
}

export function KpiStrip({ kpi, isLoading }: KpiStripProps) {
  if (isLoading) {
    return (
      <section aria-label="Ringkasan KPI" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 space-y-2"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </section>
    );
  }

  const totalCustomers = kpi?.totalCustomers ?? 0;
  const onlinePppoeCount = kpi?.onlinePppoeCount ?? 0;
  const onlineNormalCount = kpi?.onlineNormalCount ?? 0;
  const openTicketsCount = kpi?.openTicketsCount ?? 0;
  const alertCount = kpi?.alertCount ?? 0;
  const criticalAlertCount = kpi?.criticalAlertCount ?? 0;
  const totalTrafficMbps = kpi?.totalTrafficMbps ?? 0;
  const totalCapacityMbps = kpi?.totalCapacityMbps ?? 0;
  const avgUtilizationPct = Math.min(100, Math.max(0, kpi?.avgUtilizationPct ?? 0));

  const alertColor =
    criticalAlertCount > 0
      ? 'text-rose-400'
      : alertCount > 0
        ? 'text-amber-400'
        : 'text-emerald-400';

  const trafficBarColor =
    avgUtilizationPct >= 85
      ? 'bg-rose-500'
      : avgUtilizationPct >= 70
        ? 'bg-amber-500'
        : 'bg-sky-500';

  return (
    <section aria-label="Ringkasan KPI" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            PELANGGAN
          </span>
          <Users className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        </div>
        <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-100">
          {totalCustomers}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          PPPoE: <span className="text-slate-200">{onlinePppoeCount}/{totalCustomers}</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            NORMAL
          </span>
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        </div>
        <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
          {onlineNormalCount}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          Tiket: <span className="text-slate-200">{openTicketsCount}</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            ALERT
          </span>
          <AlertTriangle
            className={cn(
              'h-3.5 w-3.5',
              criticalAlertCount > 0
                ? 'text-rose-400'
                : alertCount > 0
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            )}
            aria-hidden="true"
          />
        </div>
        <div className={cn('mt-1.5 font-mono text-2xl font-bold tabular-nums', alertColor)}>
          {alertCount}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          Kritis:{' '}
          <span className={criticalAlertCount > 0 ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
            {criticalAlertCount}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            TRAFIK
          </span>
          <Activity className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        </div>
        <div className="mt-1.5 truncate font-mono text-lg sm:text-xl font-bold tabular-nums text-sky-400">
          {totalTrafficMbps.toFixed(1)}
          <span className="text-xs font-normal text-slate-400"> / {totalCapacityMbps} Mbps</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div
            role="progressbar"
            aria-label="Utilisasi trafik total"
            aria-valuenow={avgUtilizationPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className={cn('h-full rounded-full transition-all duration-300', trafficBarColor)}
              style={{ width: `${avgUtilizationPct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] tabular-nums text-slate-300">
            {avgUtilizationPct}%
          </span>
        </div>
      </div>
    </section>
  );
}
