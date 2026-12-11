import { AlertTriangle, CheckCircle2, Clock, Wallet } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { BillingSummary } from '@/types/billing';

interface BillingKpiStripProps {
  summary?: BillingSummary;
  isLoading: boolean;
}

export function BillingKpiStrip({ summary, isLoading }: BillingKpiStripProps) {
  const { t, formatCurrency } = useI18n();

  if (isLoading) {
    return (
      <section aria-label={t('billing.title')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </section>
    );
  }

  const overdueCount = summary?.overdueCount ?? 0;
  const isolatedCount = summary?.isolatedCustomersCount ?? 0;
  const overdueAndIsolated = overdueCount + isolatedCount;

  const totalBilledFormatted = formatCurrency(summary?.totalBilledAmount ?? 0);
  const totalPaidFormatted = formatCurrency(summary?.totalPaidAmount ?? 0);
  const totalUnpaidFormatted = formatCurrency(summary?.totalOutstandingAmount ?? 0);

  return (
    <section aria-label={t('billing.title')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t('billing.kpi.totalBilled')}
          </span>
          <Wallet className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
        </div>
        <div
          title={totalBilledFormatted}
          className="mt-1.5 truncate font-mono text-lg xl:text-xl font-bold tabular-nums text-slate-100"
        >
          {totalBilledFormatted}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          {t('billing.kpi.invoiceCount', { count: summary?.totalInvoices ?? 0 })}
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t('billing.kpi.paid')}
          </span>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
        </div>
        <div
          title={totalPaidFormatted}
          className="mt-1.5 truncate font-mono text-lg xl:text-xl font-bold tabular-nums text-emerald-400"
        >
          {totalPaidFormatted}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          {t('billing.kpi.invoiceCount', { count: summary?.paidCount ?? 0 })}
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t('billing.kpi.unpaid')}
          </span>
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
        </div>
        <div
          title={totalUnpaidFormatted}
          className="mt-1.5 truncate font-mono text-lg xl:text-xl font-bold tabular-nums text-amber-400"
        >
          {totalUnpaidFormatted}
        </div>
        <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
          {t('billing.kpi.invoiceCount', {
            count: (summary?.unpaidCount ?? 0) + overdueCount,
          })}
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t('billing.kpi.overdueIsolated')}
          </span>
          <AlertTriangle
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              overdueCount > 0
                ? 'text-rose-400'
                : isolatedCount > 0
                  ? 'text-violet-400'
                  : 'text-emerald-400'
            )}
            aria-hidden="true"
          />
        </div>
        <div
          className={cn(
            'mt-1.5 font-mono text-lg xl:text-xl font-bold tabular-nums',
            overdueCount > 0
              ? 'text-rose-400'
              : isolatedCount > 0
                ? 'text-violet-400'
                : 'text-emerald-400'
          )}
        >
          {overdueAndIsolated}
        </div>
        <div className="mt-1 truncate font-mono text-[11px] tabular-nums text-slate-400">
          <span className={overdueCount > 0 ? 'text-rose-400' : undefined}>
            {overdueCount} {t('billing.filter.overdue').toLowerCase()}
          </span>
          {' · '}
          <span className={isolatedCount > 0 ? 'text-violet-400' : undefined}>
            {isolatedCount} {t('billing.status.isolated').toLowerCase()}
          </span>
        </div>
      </div>
    </section>
  );
}
