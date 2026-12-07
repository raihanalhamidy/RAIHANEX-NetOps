import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  Loader2,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ExtendDueModal } from '@/components/billing/ExtendDueModal';
import { InvoiceTable } from '@/components/billing/InvoiceTable';
import { PackagesPanel } from '@/components/billing/PackagesPanel';
import { PayInvoiceModal } from '@/components/billing/PayInvoiceModal';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { getBillingPeriodOptions, getCurrentBillingPeriod } from '@/config/billing';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  useBillingInvoices,
  useBillingMutations,
  useBillingPackages,
  useBillingSummary,
} from '@/hooks/useBilling';
import { cn } from '@/lib/utils';
import type { Invoice, InvoiceStatus } from '@/types/billing';

type BillingTab = 'invoices' | 'packages';

export function BillingPage() {
  const { user } = useAuth();
  const { t, formatCurrency } = useI18n();
  const isAdmin = user?.role === 'admin';

  const currentPeriod = useMemo(() => getCurrentBillingPeriod(), []);
  const periodOptions = useMemo(() => getBillingPeriodOptions(), []);

  const [tab, setTab] = useState<BillingTab>('invoices');
  const [period, setPeriod] = useState<string>(currentPeriod);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [search, setSearch] = useState('');
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [extendingInvoice, setExtendingInvoice] = useState<Invoice | null>(null);

  const summaryQuery = useBillingSummary(period || undefined);
  const invoicesQuery = useBillingInvoices({
    period: period || undefined,
    status: statusFilter || undefined,
    search: search || undefined,
  });
  const packagesQuery = useBillingPackages();
  const mutations = useBillingMutations();

  const summary = summaryQuery.data;
  const busyInvoiceId = mutations.voidInvoice.isPending
    ? mutations.voidInvoice.variables?.invoiceId ?? null
    : null;
  const restoringCustomerId = mutations.manualRestore.isPending
    ? mutations.manualRestore.variables?.customerId ?? null
    : null;
  const deletingPkgId = mutations.deletePackage.isPending
    ? (mutations.deletePackage.variables ?? null)
    : null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('billing.title')}
        actions={
          <>
            <div className="w-40">
              <label htmlFor="billing-period" className="sr-only">
                {t('billing.period')}
              </label>
              <Select
                id="billing-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="h-8 bg-slate-900/70 font-mono text-xs"
              >
                <option value="">{t('billing.allPeriods')}</option>
                {periodOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </div>

            {isAdmin && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={mutations.runAutoIsolate.isPending}
                  onClick={() => void mutations.runAutoIsolate.mutateAsync().catch(() => undefined)}
                >
                  {mutations.runAutoIsolate.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  )}
                  {t('billing.action.checkIsolate')}
                </Button>

                <Button
                  size="sm"
                  variant="primary"
                  disabled={mutations.generateInvoices.isPending}
                  onClick={() =>
                    void mutations.generateInvoices
                      .mutateAsync({ billingPeriod: period || currentPeriod })
                      .catch(() => undefined)
                  }
                >
                  {mutations.generateInvoices.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {t('billing.action.generate')}
                </Button>
              </>
            )}
          </>
        }
      />

      {/* 4 KPI Cards */}
      <section aria-label={t('billing.title')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4"
            >
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))
        ) : (
          <>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('billing.kpi.totalBilled')}
                </span>
                <Wallet className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate font-mono text-lg sm:text-xl font-bold tabular-nums text-slate-100">
                {formatCurrency(summary?.totalBilledAmount ?? 0)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {t('billing.kpi.invoiceCount', { count: summary?.totalInvoices ?? 0 })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('billing.kpi.paid')}
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate font-mono text-lg sm:text-xl font-bold tabular-nums text-emerald-400">
                {formatCurrency(summary?.totalPaidAmount ?? 0)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {t('billing.kpi.invoiceCount', { count: summary?.paidCount ?? 0 })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('billing.kpi.unpaid')}
                </span>
                <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate font-mono text-lg sm:text-xl font-bold tabular-nums text-amber-400">
                {formatCurrency(summary?.totalOutstandingAmount ?? 0)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {t('billing.kpi.invoiceCount', {
                  count: (summary?.unpaidCount ?? 0) + (summary?.overdueCount ?? 0),
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('billing.kpi.overdueIsolated')}
                </span>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              </div>
              <div
                className={cn(
                  'mt-1.5 font-mono text-2xl font-bold tabular-nums',
                  (summary?.overdueCount ?? 0) + (summary?.isolatedCustomersCount ?? 0) > 0
                    ? 'text-rose-400'
                    : 'text-emerald-400'
                )}
              >
                {(summary?.overdueCount ?? 0) + (summary?.isolatedCustomersCount ?? 0)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {t('billing.kpi.overdueIsolatedCount', {
                  overdue: summary?.overdueCount ?? 0,
                  isolated: summary?.isolatedCustomersCount ?? 0,
                })}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Tab Switcher */}
      <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/70 p-1">
        {(['invoices', 'packages'] as const).map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              {t(key === 'invoices' ? 'billing.tab.invoices' : 'billing.tab.packages')}
            </button>
          );
        })}
      </div>

      {tab === 'invoices' ? (
        <InvoiceTable
          invoices={invoicesQuery.data ?? []}
          isLoading={invoicesQuery.isLoading}
          isAdmin={isAdmin}
          statusFilter={statusFilter}
          search={search}
          busyInvoiceId={busyInvoiceId}
          restoringCustomerId={restoringCustomerId}
          onStatusFilterChange={setStatusFilter}
          onSearchChange={setSearch}
          onPayInvoice={setPayingInvoice}
          onExtendInvoice={setExtendingInvoice}
          onVoidInvoice={(invoiceId) => mutations.voidInvoice.mutateAsync({ invoiceId })}
          onRestoreCustomer={(customerId) => mutations.manualRestore.mutateAsync({ customerId })}
        />
      ) : (
        <PackagesPanel
          packages={packagesQuery.data ?? []}
          isLoading={packagesQuery.isLoading}
          isAdmin={isAdmin}
          isSubmitting={
            mutations.createPackage.isPending || mutations.updatePackage.isPending
          }
          deletingId={deletingPkgId}
          onCreate={(payload) => mutations.createPackage.mutateAsync(payload)}
          onUpdate={(params) => mutations.updatePackage.mutateAsync(params)}
          onDelete={(packageId) => mutations.deletePackage.mutateAsync(packageId)}
        />
      )}

      <PayInvoiceModal
        invoice={payingInvoice}
        isSubmitting={mutations.payInvoice.isPending}
        onClose={() => setPayingInvoice(null)}
        onSubmit={(params) => mutations.payInvoice.mutateAsync(params)}
      />

      <ExtendDueModal
        invoice={extendingInvoice}
        isSubmitting={mutations.extendInvoice.isPending}
        onClose={() => setExtendingInvoice(null)}
        onSubmit={(params) => mutations.extendInvoice.mutateAsync(params)}
      />
    </div>
  );
}
