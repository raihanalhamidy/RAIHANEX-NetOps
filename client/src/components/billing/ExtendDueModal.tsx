import { CalendarPlus, Loader2 } from 'lucide-react';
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

  useEffect(() => {
    if (!invoice) return;
    setMode('days');
    setExtendDays('3');
    setNewDueDate(addDaysToIsoDate(invoice.dueDate, 3));
    setNote('');
  }, [invoice?.id, invoice?.dueDate]);

  const parsedDays = Number(extendDays);
  const isDaysValid = Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90;
  const minDate = invoice ? addDaysToIsoDate(invoice.dueDate, 1) : '';
  const isDateValid = Boolean(invoice && newDueDate && newDueDate > invoice.dueDate);
  const canSubmit = mode === 'days' ? isDaysValid : isDateValid;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!invoice || !canSubmit || isSubmitting) return;
    try {
      await onSubmit({
        invoiceId: invoice.id,
        payload: {
          ...(mode === 'days' ? { extendDays: parsedDays } : { newDueDate }),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      onClose();
    } catch {
      // Error ditangani toast oleh hook
    }
  };

  return (
    <Dialog open={Boolean(invoice)} onClose={onClose} title={t('billing.extend.title')}>
      {invoice && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-100">
                {invoice.customer.fullName}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                {invoice.invoiceNumber}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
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
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              )}
            >
              {t('billing.extend.modeDate')}
            </button>
          </div>

          {mode === 'days' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="extend-days" className="text-xs font-medium text-slate-300">
                  {t('billing.extend.daysLabel')}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExtendDays('3')}
                    className={cn(
                      'rounded-md border px-2 py-1 font-mono text-xs transition-colors cursor-pointer',
                      extendDays === '3'
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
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
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {t('billing.extend.preset7')}
                  </button>
                </div>
              </div>
              <Input
                id="extend-days"
                type="number"
                min={1}
                max={90}
                required
                value={extendDays}
                onChange={(e) => setExtendDays(e.target.value)}
                className="h-9 font-mono tabular-nums text-sm"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="extend-date" className="block text-xs font-medium text-slate-300">
                {t('billing.extend.dateLabel')}
              </label>
              <Input
                id="extend-date"
                type="date"
                min={minDate}
                required
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="h-9 font-mono tabular-nums text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="extend-note" className="block text-xs font-medium text-slate-300">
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

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button size="sm" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              {t('billing.action.cancel')}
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
