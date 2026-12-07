import { Receipt, Search } from 'lucide-react';
import { useState } from 'react';
import { InvoiceTableRow } from '@/components/billing/InvoiceTableRow';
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

const STATUS_FILTERS: Array<{ value: StatusFilterValue; labelKey: TranslationKey }> = [
  { value: '', labelKey: 'billing.filter.all' },
  { value: 'unpaid', labelKey: 'billing.filter.unpaid' },
  { value: 'overdue', labelKey: 'billing.filter.overdue' },
  { value: 'paid', labelKey: 'billing.filter.paid' },
  { value: 'void', labelKey: 'billing.filter.void' },
];

interface InvoiceTableProps {
  invoices: Invoice[];
  isLoading: boolean;
  isAdmin: boolean;
  statusFilter: StatusFilterValue;
  search: string;
  busyInvoiceId: string | null;
  restoringCustomerId: string | null;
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
  isAdmin,
  statusFilter,
  search,
  busyInvoiceId,
  restoringCustomerId,
  onStatusFilterChange,
  onSearchChange,
  onPayInvoice,
  onExtendInvoice,
  onVoidInvoice,
  onRestoreCustomer,
}: InvoiceTableProps) {
  const { t } = useI18n();
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Invoice | null>(null);

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    try {
      await onVoidInvoice(voidTarget.id);
      setVoidTarget(null);
    } catch {
      // Error ditangani toast oleh hook
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    try {
      await onRestoreCustomer(restoreTarget.customerId);
      setRestoreTarget(null);
    } catch {
      // Error ditangani toast oleh hook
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
                  'h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                )}
              >
                {t(opt.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <label htmlFor="billing-search" className="sr-only">
            {t('billing.searchLabel')}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
            className="h-9 bg-slate-900/70 pl-9 text-sm"
          />
        </div>
      </div>

      <SurfaceCard noPadding className="overflow-hidden">
        <div className="overflow-x-auto xl:overflow-x-visible">
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-900/95 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.customer')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.package')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.amount')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.dueDate')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.status')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5 text-right">
                  {t('billing.col.actions')}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60">
              {isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-8 w-36" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-24" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-24" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-24" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-20" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="ml-auto h-8 w-20" />
                    </td>
                  </tr>
                ))
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4">
                    <EmptyState
                      icon={<Receipt className="h-4 w-4 text-slate-400" aria-hidden="true" />}
                      message={t('billing.emptyInvoices')}
                    />
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <InvoiceTableRow
                    key={inv.id}
                    invoice={inv}
                    isAdmin={isAdmin}
                    isBusy={busyInvoiceId === inv.id || restoringCustomerId === inv.customerId}
                    onPay={onPayInvoice}
                    onExtend={onExtendInvoice}
                    onVoid={setVoidTarget}
                    onRestore={setRestoreTarget}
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
        confirmLabel={t('billing.action.void')}
        cancelLabel={t('billing.action.cancel')}
        variant="danger"
        isPending={Boolean(voidTarget && busyInvoiceId === voidTarget.id)}
        onConfirm={() => void handleConfirmVoid()}
        onCancel={() => setVoidTarget(null)}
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
        cancelLabel={t('billing.action.cancel')}
        variant="primary"
        isPending={Boolean(restoreTarget && restoringCustomerId === restoreTarget.customerId)}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setRestoreTarget(null)}
      />
    </div>
  );
}
