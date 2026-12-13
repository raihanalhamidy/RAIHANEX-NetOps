import { AlertCircle, CalendarPlus, Loader2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { addDaysToIsoDate } from '@/config/billing';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { ExtendInvoicePayload, Invoice } from '@/types/billing';

interface ExtendDueModalProps {
  invoice: Invoice | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (params: { invoiceId: string; payload: ExtendInvoicePayload }) => Promise<unknown>;
}

export function ExtendDueModal({
  invoice,
  isSubmitting,
  onClose,
  onSubmit,
}: ExtendDueModalProps) {
  const { t, formatDate } = useI18n();
  const [mode, setMode] = useState<'days' | 'date'>('days');
  const [extendDays, setExtendDays] = useState('3');
  const [newDueDate, setNewDueDate] = useState('');
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState<{ days?: boolean; date?: boolean }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setMode('days');
    setExtendDays('3');
    setNewDueDate(invoice ? addDaysToIsoDate(invoice.dueDate, 3) : '');
    setNote('');
    setTouched({});
    setSubmitError(null);
  }, [invoice]);

  const parsedDays = Number(extendDays);
  const isDaysValid =
    extendDays.trim() !== '' && Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90;
  const minDate = invoice ? addDaysToIsoDate(invoice.dueDate, 1) : '';
  const isDateValid = Boolean(invoice && newDueDate && newDueDate > invoice.dueDate);
  const canSubmit = mode === 'days' ? isDaysValid : isDateValid;
  const daysError = touched.days && !isDaysValid ? t('billing.extend.daysError') : null;
  const dateError = touched.date && !isDateValid ? t('billing.extend.dateError') : null;
  const projectedDueDate =
    invoice && mode === 'days' && isDaysValid
      ? addDaysToIsoDate(invoice.dueDate, parsedDays)
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!invoice || isSubmitting) return;
    if (!canSubmit) {
      setTouched({ days: mode === 'days', date: mode === 'date' });
      return;
    }
    setSubmitError(null);
    try {
      await onSubmit({
        invoiceId: invoice.id,
        payload: {
          ...(mode === 'days' ? { extendDays: parsedDays } : { newDueDate }),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('billing.toast.extendError'));
    }
  };

  return (
    <Dialog
      open={Boolean(invoice)}
      disableDismiss={isSubmitting}
      onClose={onClose}
      title={t('billing.extend.title')}
    >
      {invoice && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-zinc-100">
                {invoice.customer.fullName}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-zinc-400">
                {invoice.invoiceNumber}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {t('billing.extend.currentDue')}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-amber-400">
                {formatDate(invoice.dueDate)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('days')}
              className={cn(
                'h-8 flex-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                mode === 'days'
                  ? 'border-accent/50 bg-accent/15 text-zinc-100'
                  : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
              )}
            >
              {t('billing.extend.modeDays')}
            </button>
            <button
              type="button"
              onClick={() => setMode('date')}
              className={cn(
                'h-8 flex-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                mode === 'date'
                  ? 'border-accent/50 bg-accent/15 text-zinc-100'
                  : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
              )}
            >
              {t('billing.extend.modeDate')}
            </button>
          </div>

          {mode === 'days' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="extend-days" className="text-xs font-medium text-zinc-300">
                  {t('billing.extend.daysLabel')}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExtendDays('3')}
                    className={cn(
                      'rounded-md border px-2 py-1 font-mono text-xs transition-colors cursor-pointer',
                      extendDays === '3'
                        ? 'border-accent/50 bg-accent/15 text-zinc-100'
                        : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                    )}
                  >
                    {t('billing.extend.preset3')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtendDays('7')}
                    className={cn(
                      'rounded-md border px-2 py-1 font-mono text-xs transition-colors cursor-pointer',
                      extendDays === '7'
                        ? 'border-accent/50 bg-accent/15 text-zinc-100'
                        : 'border-white/[0.08] bg-surface-muted/80 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                    )}
                  >
                    {t('billing.extend.preset7')}
                  </button>
                </div>
              </div>
              <Input
                id="extend-days"
                type="number"
                step={1}
                min={1}
                max={90}
                required
                value={extendDays}
                aria-invalid={Boolean(daysError)}
                onBlur={() => setTouched((prev) => ({ ...prev, days: true }))}
                onChange={(e) => {
                  setExtendDays(e.target.value);
                  setSubmitError(null);
                }}
                className="h-9 font-mono tabular-nums text-sm"
              />
              {daysError ? (
                <p role="alert" className="text-xs text-rose-400">
                  {daysError}
                </p>
              ) : (
                projectedDueDate && (
                  <p className="font-mono text-[11px] text-accent-soft">
                    {t('billing.extend.preview', { date: formatDate(projectedDueDate) })}
                  </p>
                )
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="extend-date" className="block text-xs font-medium text-zinc-300">
                {t('billing.extend.dateLabel')}
              </label>
              <Input
                id="extend-date"
                type="date"
                min={minDate}
                required
                value={newDueDate}
                aria-invalid={Boolean(dateError)}
                onBlur={() => setTouched((prev) => ({ ...prev, date: true }))}
                onChange={(e) => {
                  setNewDueDate(e.target.value);
                  setSubmitError(null);
                }}
                className="h-9 font-mono tabular-nums text-sm"
              />
              {dateError && (
                <p role="alert" className="text-xs text-rose-400">
                  {dateError}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="extend-note" className="block text-xs font-medium text-zinc-300">
              {t('billing.extend.noteLabel')}
            </label>
            <Textarea
              id="extend-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder={t('billing.extend.notePlaceholder')}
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
            <Button
              size="sm"
              type="submit"
              variant="primary"
              disabled={!canSubmit || isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t('billing.action.save')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
