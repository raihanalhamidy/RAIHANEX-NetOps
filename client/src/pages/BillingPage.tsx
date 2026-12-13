import { useMemo, useState } from 'react';
import { BillingHeaderActions } from '@/components/billing/BillingHeaderActions';
import { BillingKpiStrip } from '@/components/billing/BillingKpiStrip';
import { CreateSingleInvoiceModal } from '@/components/billing/CreateSingleInvoiceModal';
import { ExtendDueModal } from '@/components/billing/ExtendDueModal';
import { InvoiceTable } from '@/components/billing/InvoiceTable';
import { PackagesPanel } from '@/components/billing/PackagesPanel';
import { PayInvoiceModal } from '@/components/billing/PayInvoiceModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageHeader } from '@/components/ui/PageHeader';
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
type HeaderConfirmAction = 'generate' | 'autoIsolate' | null;

export function BillingPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const isAdmin = user?.role === 'admin';

  const currentPeriod = useMemo(() => getCurrentBillingPeriod(), []);
  const periodOptions = useMemo(() => getBillingPeriodOptions(), []);

  const [tab, setTab] = useState<BillingTab>('invoices');
  const [period, setPeriod] = useState<string>(currentPeriod);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [search, setSearch] = useState('');
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [extendingInvoice, setExtendingInvoice] = useState<Invoice | null>(null);
  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<HeaderConfirmAction>(null);
  const [headerConfirmError, setHeaderConfirmError] = useState<string | null>(null);

  const summaryQuery = useBillingSummary(period || undefined);
  const invoicesQuery = useBillingInvoices({
    period: period || undefined,
    status: statusFilter || undefined,
    search: search || undefined,
  });
  const packagesQuery = useBillingPackages();
  const mutations = useBillingMutations();

  const targetPeriod = period || currentPeriod;
  const busyInvoiceId = mutations.voidInvoice.isPending
    ? (mutations.voidInvoice.variables?.invoiceId ?? null)
    : null;
  const restoringCustomerId = mutations.manualRestore.isPending
    ? (mutations.manualRestore.variables?.customerId ?? null)
    : null;
  const deletingPkgId = mutations.deletePackage.isPending
    ? (mutations.deletePackage.variables ?? null)
    : null;

  const openHeaderConfirm = (action: Exclude<HeaderConfirmAction, null>) => {
    setHeaderConfirmError(null);
    setConfirmAction(action);
  };

  const handleConfirmHeaderAction = async () => {
    if (!confirmAction) return;
    setHeaderConfirmError(null);
    try {
      if (confirmAction === 'generate') {
        await mutations.generateInvoices.mutateAsync({ billingPeriod: targetPeriod });
      } else {
        await mutations.runAutoIsolate.mutateAsync();
      }
      setConfirmAction(null);
    } catch (err) {
      setHeaderConfirmError(
        err instanceof Error
          ? err.message
          : t(
              confirmAction === 'autoIsolate'
                ? 'billing.toast.autoIsolateError'
                : 'billing.toast.generateError'
            )
      );
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('billing.title')}
        actions={
          <BillingHeaderActions
            period={period}
            periodOptions={periodOptions}
            isAdmin={isAdmin}
            isGenerating={mutations.generateInvoices.isPending}
            isRunningAutoIsolate={mutations.runAutoIsolate.isPending}
            onPeriodChange={setPeriod}
            onOpenCreateSingle={() => setSingleModalOpen(true)}
            onOpenGenerate={() => openHeaderConfirm('generate')}
            onOpenAutoIsolate={() => openHeaderConfirm('autoIsolate')}
          />
        }
      />

      <BillingKpiStrip summary={summaryQuery.data} isLoading={summaryQuery.isLoading} />

      <div
        role="tablist"
        aria-label={t('billing.title')}
        className="inline-flex rounded-lg border border-white/[0.08] bg-surface-muted/80 p-1"
      >
        {(['invoices', 'packages'] as const).map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={cn(
                'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'border-accent/35 bg-accent/15 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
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
          isError={invoicesQuery.isError}
          isAdmin={isAdmin}
          statusFilter={statusFilter}
          search={search}
          busyInvoiceId={busyInvoiceId}
          restoringCustomerId={restoringCustomerId}
          onRetry={() => void invoicesQuery.refetch()}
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
          isError={packagesQuery.isError}
          isAdmin={isAdmin}
          isSubmitting={
            mutations.createPackage.isPending || mutations.updatePackage.isPending
          }
          deletingId={deletingPkgId}
          onRetry={() => void packagesQuery.refetch()}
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

      <CreateSingleInvoiceModal
        open={singleModalOpen}
        onClose={() => setSingleModalOpen(false)}
        defaultPeriod={targetPeriod}
      />

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'autoIsolate'
            ? t('billing.confirm.autoIsolateTitle')
            : t('billing.confirm.generateTitle')
        }
        message={
          confirmAction === 'autoIsolate'
            ? t('billing.confirm.autoIsolateMessage')
            : t('billing.confirm.generateMessage', { period: targetPeriod })
        }
        confirmLabel={
          confirmAction === 'autoIsolate'
            ? t('billing.action.runIsolate')
            : t('billing.action.generate')
        }
        cancelLabel={t('billing.action.dismiss')}
        variant={confirmAction === 'autoIsolate' ? 'danger' : 'primary'}
        isPending={
          confirmAction === 'autoIsolate'
            ? mutations.runAutoIsolate.isPending
            : mutations.generateInvoices.isPending
        }
        errorMessage={headerConfirmError}
        onConfirm={() => void handleConfirmHeaderAction()}
        onCancel={() => {
          setHeaderConfirmError(null);
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
