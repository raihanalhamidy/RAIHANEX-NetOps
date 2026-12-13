import { AlertCircle, CreditCard, Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { PAYMENT_METHOD_OPTIONS } from '@/config/billing';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { Invoice, PayInvoicePayload, PaymentMethod } from '@/types/billing';

interface PayInvoiceModalProps {
  invoice: Invoice | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (params: { invoiceId: string; payload: PayInvoicePayload }) => Promise<unknown>;
}

export function PayInvoiceModal({
  invoice,
  isSubmitting,
  onClose,
  onSubmit,
}: PayInvoiceModalProps) {
  const { t, formatCurrency } = useI18n();
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setMethod('cash');
    setReference('');
    setNote('');
    setSubmitError(null);
  }, [invoice]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!invoice || isSubmitting) return;
    setSubmitError(null);
    try {
      await onSubmit({
        invoiceId: invoice.id,
        payload: {
          method,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('billing.toast.payError'));
    }
  };

  return (
    <Dialog
      open={Boolean(invoice)}
      disableDismiss={isSubmitting}
      onClose={onClose}
      title={t('billing.pay.title')}
    >
      {invoice && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-zinc-100">
                {invoice.customer.fullName}
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-400">
                {invoice.invoiceNumber} · {invoice.packageName}
              </div>
            </div>
            <div className="shrink-0 font-mono text-base font-bold tabular-nums text-emerald-400">
              {formatCurrency(invoice.amount)}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-300">
              {t('billing.pay.method')}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {PAYMENT_METHOD_OPTIONS.map((opt) => {
                const selected = method === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMethod(opt.value)}
                    className={cn(
                      'h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                      selected
                        ? 'border-accent/50 bg-accent/15 text-zinc-100'
                        : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                    )}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pay-reference" className="block text-xs font-medium text-zinc-300">
              {t('billing.pay.reference')}
            </label>
            <Input
              id="pay-reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              maxLength={120}
              placeholder={t('billing.pay.referencePlaceholder')}
              className="h-9 font-mono text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pay-note" className="block text-xs font-medium text-zinc-300">
              {t('billing.pay.note')}
            </label>
            <Textarea
              id="pay-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder={t('billing.pay.notePlaceholder')}
              className="min-h-[68px] text-sm"
            />
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button size="sm" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              {t('billing.action.close')}
            </Button>
            <Button size="sm" type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t('billing.action.pay')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
