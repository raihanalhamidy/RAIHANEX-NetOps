import { Ban, CalendarPlus, CreditCard, Unlock } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { INVOICE_STATUS_KEY, INVOICE_STATUS_TONE } from '@/config/billing';
import { useI18n } from '@/contexts/I18nContext';
import type { Invoice } from '@/types/billing';

interface InvoiceTableRowProps {
  invoice: Invoice;
  isAdmin: boolean;
  isBusy: boolean;
  isConfirmingVoid: boolean;
  onPay: (invoice: Invoice) => void;
  onExtend: (invoice: Invoice) => void;
  onVoidClick: (invoiceId: string) => void;
  onRestore: (customerId: string) => void;
}

export function InvoiceTableRow({
  invoice,
  isAdmin,
  isBusy,
  isConfirmingVoid,
  onPay,
  onExtend,
  onVoidClick,
  onRestore,
}: InvoiceTableRowProps) {
  const { t, formatDate, formatCurrency } = useI18n();

  const isOpen = invoice.status === 'unpaid' || invoice.status === 'overdue';
  const isIsolated = invoice.customer.billingStatus === 'isolated';

  const dueTooltipParts: string[] = [];
  if (invoice.extensionDays > 0) {
    dueTooltipParts.push(
      t('billing.due.originalTooltip', { date: formatDate(invoice.originalDueDate) })
    );
  }
  if (invoice.extensionNote) {
    dueTooltipParts.push(t('billing.due.noteTooltip', { note: invoice.extensionNote }));
  }
  const dueTooltip = dueTooltipParts.join(' · ') || undefined;

  const pillLabel =
    isIsolated && isOpen
      ? t('billing.status.isolated')
      : t(INVOICE_STATUS_KEY[invoice.status]);
  const pillTone =
    isIsolated && isOpen ? 'violet' : INVOICE_STATUS_TONE[invoice.status];
  const statusTitle =
    isIsolated && isOpen
      ? t('billing.status.isolatedInvoiceTooltip', {
          status: t(INVOICE_STATUS_KEY[invoice.status]),
        })
      : undefined;

  return (
    <tr className="transition-colors hover:bg-slate-800/40">
      <th scope="row" className="px-3 py-2.5 font-normal">
        <div className="max-w-[190px] truncate text-sm font-semibold text-slate-100">
          {invoice.customer.fullName}
        </div>
        <div className="mt-0.5 max-w-[230px] truncate font-mono text-[11px] text-slate-400">
          {invoice.customer.pppoeUsername} · {invoice.invoiceNumber}
        </div>
      </th>

      <td className="px-3 py-2.5 text-xs text-slate-300 whitespace-nowrap">
        {invoice.packageName}
      </td>

      <td className="px-3 py-2.5 font-mono text-xs font-semibold tabular-nums text-slate-100 whitespace-nowrap">
        {formatCurrency(invoice.amount)}
      </td>

      <td className="px-3 py-2.5 whitespace-nowrap" title={dueTooltip}>
        <span className="font-mono text-xs tabular-nums text-slate-200">
          {formatDate(invoice.dueDate)}
        </span>
        {invoice.extensionDays > 0 && (
          <span className="ml-1.5 font-mono text-[11px] tabular-nums text-sky-400">
            {t('billing.due.extendedShort', { days: invoice.extensionDays })}
          </span>
        )}
      </td>

      <td className="px-3 py-2.5 whitespace-nowrap" title={statusTitle}>
        <StatusPill label={pillLabel} tone={pillTone} />
      </td>

      <td className="px-3 py-2.5 text-right whitespace-nowrap">
        {isOpen || isIsolated ? (
          <div className="inline-flex items-center justify-end gap-1.5">
            {isOpen && (
              <>
                <IconActionButton
                  variant="primary"
                  disabled={isBusy}
                  icon={<CreditCard className="h-3.5 w-3.5" aria-hidden="true" />}
                  label={t('billing.action.pay')}
                  onClick={() => onPay(invoice)}
                />
                <IconActionButton
                  disabled={isBusy}
                  icon={<CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  label={t('billing.action.extend')}
                  onClick={() => onExtend(invoice)}
                />
              </>
            )}
            {isIsolated && (
              <IconActionButton
                variant="primary"
                disabled={isBusy}
                icon={<Unlock className="h-3.5 w-3.5" aria-hidden="true" />}
                label={t('billing.action.restore')}
                onClick={() => onRestore(invoice.customerId)}
              />
            )}
            {isOpen && isAdmin && (
              <IconActionButton
                variant="danger"
                tooltipAlign="right"
                disabled={isBusy}
                icon={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
                label={
                  isConfirmingVoid
                    ? t('billing.action.confirmVoid')
                    : t('billing.action.void')
                }
                className={isConfirmingVoid ? 'border-rose-500 bg-rose-500/30' : ''}
                onClick={() => onVoidClick(invoice.id)}
              />
            )}
          </div>
        ) : (
          <span className="font-mono text-xs text-slate-600">—</span>
        )}
      </td>
    </tr>
  );
}
