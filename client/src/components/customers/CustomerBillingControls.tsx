import { AlertCircle, Check, Loader2, Lock, Pencil, Unlock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useI18n } from '@/contexts/I18nContext';
import { useBillingMutations } from '@/hooks/useBilling';
import type { CustomerItem } from '@/types/netops';

const DUE_DAY_OPTIONS = Array.from({ length: 28 }, (_, idx) => idx + 1);

interface CustomerBillingControlsProps {
  customer: CustomerItem;
}

export function CustomerBillingControls({ customer }: CustomerBillingControlsProps) {
  const { t } = useI18n();
  const { updateCustomerDueDay, manualIsolate, manualRestore } = useBillingMutations();

  const currentDueDay = customer.billingDueDay ?? 10;
  const isIsolated = customer.billingStatus === 'isolated';

  const [editingDue, setEditingDue] = useState(false);
  const [draftDueDay, setDraftDueDay] = useState(String(currentDueDay));
  const [confirmMode, setConfirmMode] = useState<'isolate' | 'restore' | null>(null);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setEditingDue(false);
    setDraftDueDay(String(customer.billingDueDay ?? 10));
    setConfirmMode(null);
    setReason('');
    setErrorMessage(null);
  }, [customer.id, customer.billingDueDay]);

  const isDueSaving = updateCustomerDueDay.isPending;
  const isActionBusy = manualIsolate.isPending || manualRestore.isPending;

  const handleSaveDueDay = async () => {
    const parsed = Number(draftDueDay);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 28 || isDueSaving) return;
    setErrorMessage(null);
    try {
      await updateCustomerDueDay.mutateAsync({
        customerId: customer.id,
        billingDueDay: parsed,
      });
      setEditingDue(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('billing.toast.dueDayError'));
    }
  };

  const handleConfirmIsolationAction = async () => {
    if (!confirmMode || isActionBusy) return;
    const cleanReason = reason.trim() || undefined;
    setErrorMessage(null);
    try {
      if (confirmMode === 'isolate') {
        await manualIsolate.mutateAsync({
          customerId: customer.id,
          payload: cleanReason ? { reason: cleanReason } : {},
        });
      } else {
        await manualRestore.mutateAsync({
          customerId: customer.id,
          payload: cleanReason ? { reason: cleanReason } : {},
        });
      }
      setConfirmMode(null);
      setReason('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : t(confirmMode === 'isolate' ? 'billing.toast.isolateError' : 'billing.toast.restoreError')
      );
    }
  };

  return (
    <section aria-label={t('billing.drawer.title')} className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {t('billing.drawer.title')}
      </div>

      <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">{t('billing.drawer.dueDayLabel')}</span>

          {editingDue ? (
            <div className="flex items-center gap-1.5">
              <div className="w-20">
                <Select
                  aria-label={t('billing.drawer.dueDayLabel')}
                  value={draftDueDay}
                  disabled={isDueSaving}
                  onChange={(e) => setDraftDueDay(e.target.value)}
                  className="h-8 font-mono text-xs"
                >
                  {DUE_DAY_OPTIONS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </Select>
              </div>
              <IconActionButton
                variant="primary"
                disabled={isDueSaving}
                icon={
                  isDueSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
                label={t('billing.action.save')}
                onClick={() => void handleSaveDueDay()}
              />
              <IconActionButton
                disabled={isDueSaving}
                icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                label={t('billing.action.close')}
                onClick={() => {
                  setEditingDue(false);
                  setDraftDueDay(String(currentDueDay));
                  setErrorMessage(null);
                }}
              />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-100">
                {t('billing.drawer.dueDayValue', { day: currentDueDay })}
              </span>
              <IconActionButton
                icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                label={t('billing.action.edit')}
                onClick={() => {
                  setDraftDueDay(String(currentDueDay));
                  setErrorMessage(null);
                  setEditingDue(true);
                }}
              />
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/60 pt-2.5">
          {confirmMode ? (
            <div className="space-y-2">
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                placeholder={t('billing.drawer.reasonPlaceholder')}
                className="h-8 text-xs"
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isActionBusy}
                  onClick={() => {
                    setConfirmMode(null);
                    setReason('');
                    setErrorMessage(null);
                  }}
                >
                  {t('billing.action.close')}
                </Button>
                <Button
                  size="sm"
                  variant={confirmMode === 'isolate' ? 'danger' : 'success'}
                  disabled={isActionBusy}
                  onClick={() => void handleConfirmIsolationAction()}
                >
                  {isActionBusy && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  {confirmMode === 'isolate'
                    ? t('billing.action.isolate')
                    : t('billing.action.restore')}
                </Button>
              </div>
            </div>
          ) : isIsolated ? (
            <Button
              size="sm"
              variant="success"
              disabled={isActionBusy}
              onClick={() => {
                setErrorMessage(null);
                setConfirmMode('restore');
              }}
              className="w-full justify-start"
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              {t('billing.action.restore')}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="danger"
              disabled={isActionBusy}
              onClick={() => {
                setErrorMessage(null);
                setConfirmMode('isolate');
              }}
              className="w-full justify-start"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {t('billing.action.isolate')}
            </Button>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    </section>
  );
}
