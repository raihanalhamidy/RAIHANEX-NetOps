import { AlertCircle, Receipt, Search } from 'lucide-react';
import { useState } from 'react';
import { InvoiceTableRow } from '@/components/billing/InvoiceTableRow';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { TranslationKey } from '@/locales/id';
import type { Invoice, InvoiceStatus } from '@/types/billing';

type StatusFilterValue = InvoiceStatus | '';

const STATUS_FILTERS: Array<{
  value: StatusFilterValue;
  labelKey: TranslationKey;
  activeClass: string;
  dotClass?: string;
}> = [
  {
    value: '',
    labelKey: 'billing.filter.all',
    activeClass: 'border-accent/50 bg-accent/15 text-zinc-100',
  },
  {
    value: 'unpaid',
    labelKey: 'billing.filter.unpaid',
    activeClass: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
    dotClass: 'bg-amber-400',
  },
  {
    value: 'overdue',
    labelKey: 'billing.filter.overdue',
    activeClass: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    dotClass: 'bg-rose-400',
  },
  {
    value: 'paid',
    labelKey: 'billing.filter.paid',
    activeClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
    dotClass: 'bg-emerald-400',
  },
  {
    value: 'void',
    labelKey: 'billing.filter.void',
    activeClass: 'border-white/20 bg-white/10 text-zinc-200',
    dotClass: 'bg-zinc-400',
  },
];

interface InvoiceTableProps {
  invoices: Invoice[];
  isLoading: boolean;
  isError?: boolean;
  isAdmin: boolean;
  statusFilter: StatusFilterValue;
  search: string;
  busyInvoiceId: string | null;
  restoringCustomerId: string | null;
  onRetry?: () => void;
  onStatusFilterChange: (next: StatusFilterValue) => void;
  onSearchChange: (next: string) => void;
  onPayInvoice: (invoice: Invoice) => void;
  onExtendInvoice: (invoice: Invoice) => void;
  onVoidInvoice: (invoiceId: string) => Promise<unknown>;
  onRestoreCustomer: (customerId: string) => Promise<unknown>;
}

export function InvoiceTable({
  invoices,
  isLoading,
  isError = false,
  isAdmin,
  statusFilter,
  search,
  busyInvoiceId,
  restoringCustomerId,
  onRetry,
  onStatusFilterChange,
  onSearchChange,
  onPayInvoice,
  onExtendInvoice,
  onVoidInvoice,
  onRestoreCustomer,
}: InvoiceTableProps) {
  const { t } = useI18n();
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null);
  const [voidError, setVoidError] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Invoice | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    setVoidError(null);
    try {
      await onVoidInvoice(voidTarget.id);
      setVoidTarget(null);
    } catch (err) {
      setVoidError(err instanceof Error ? err.message : t('billing.toast.voidError'));
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setRestoreError(null);
    try {
      await onRestoreCustomer(restoreTarget.customerId);
      setRestoreTarget(null);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : t('billing.toast.restoreError'));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => onStatusFilterChange(opt.value)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? opt.activeClass
                    : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                )}
              >
                {opt.dotClass && (
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', opt.dotClass)}
                    aria-hidden="true"
                  />
                )}
                {t(opt.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <label htmlFor="billing-search" className="sr-only">
            {t('billing.searchLabel')}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <Input
            id="billing-search"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('billing.searchPlaceholder')}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-9 bg-surface-muted/85 pl-9 text-sm"
          />
        </div>
      </div>

      <SurfaceCard noPadding className="overflow-hidden">
        <div className="overflow-x-auto xl:overflow-x-visible">
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-surface-muted/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <tr>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.invoice')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.customer')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.package')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.amount')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.dueDate')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                  {t('billing.col.status')}
                </th>
                <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5 text-right">
                  {t('billing.col.actions')}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06]">
              {isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2.5"><Skeleton className="h-8 w-28" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="h-8 w-36" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="h-5 w-24" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="h-5 w-24" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="h-5 w-24" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="h-5 w-20" /></td>
                    <td className="px-3 py-2.5"><Skeleton className="ml-auto h-8 w-20" /></td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <EmptyState
                      icon={<AlertCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />}
                      message={t('billing.error.loadInvoices')}
                      action={
                        onRetry && (
                          <Button size="sm" variant="outline" onClick={onRetry}>
                            {t('common.retry')}
                          </Button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <EmptyState
                      icon={<Receipt className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
                      message={t('billing.emptyInvoices')}
                    />
                  </td>
                </tr>
              ) : (
                invoices.map((inv, idx) => (
                  <InvoiceTableRow
                    key={inv.id}
                    invoice={inv}
                    isAdmin={isAdmin}
                    isFirstRow={idx === 0}
                    isBusy={busyInvoiceId === inv.id || restoringCustomerId === inv.customerId}
                    onPay={onPayInvoice}
                    onExtend={onExtendInvoice}
                    onVoid={(target) => {
                      setVoidError(null);
                      setVoidTarget(target);
                    }}
                    onRestore={(target) => {
                      setRestoreError(null);
                      setRestoreTarget(target);
                    }}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(voidTarget)}
        title={t('billing.confirm.voidTitle')}
        message={
          voidTarget
            ? t('billing.confirm.voidMessage', {
                invoice: voidTarget.invoiceNumber,
                customer: voidTarget.customer.fullName,
              })
            : ''
        }
        confirmLabel={t('billing.action.voidConfirm')}
        cancelLabel={t('billing.action.dismiss')}
        variant="danger"
        isPending={Boolean(voidTarget && busyInvoiceId === voidTarget.id)}
        errorMessage={voidError}
        onConfirm={() => void handleConfirmVoid()}
        onCancel={() => {
          setVoidError(null);
          setVoidTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title={t('billing.confirm.restoreTitle')}
        message={
          restoreTarget
            ? t('billing.confirm.restoreMessage', {
                customer: restoreTarget.customer.fullName,
              })
            : ''
        }
        confirmLabel={t('billing.action.restore')}
        cancelLabel={t('billing.action.dismiss')}
        variant="primary"
        isPending={Boolean(restoreTarget && restoringCustomerId === restoreTarget.customerId)}
        errorMessage={restoreError}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => {
          setRestoreError(null);
          setRestoreTarget(null);
        }}
      />
    </div>
  );
}
