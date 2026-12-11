import { Check, Loader2, Pencil, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Select } from '@/components/ui/Select';
import { useI18n } from '@/contexts/I18nContext';
import { useBillingMutations } from '@/hooks/useBilling';

const DUE_DAY_OPTIONS = Array.from({ length: 28 }, (_, idx) => idx + 1);

interface CustomerDueDayRowProps {
  customerId: string;
  currentDueDay: number;
  onError: (msg: string | null) => void;
}

export function CustomerDueDayRow({
  customerId,
  currentDueDay,
  onError,
}: CustomerDueDayRowProps) {
  const { t } = useI18n();
  const { updateCustomerDueDay } = useBillingMutations();

  const [editingDue, setEditingDue] = useState(false);
  const [draftDueDay, setDraftDueDay] = useState(String(currentDueDay));

  useEffect(() => {
    setEditingDue(false);
    setDraftDueDay(String(currentDueDay));
  }, [customerId, currentDueDay]);

  const isDueSaving = updateCustomerDueDay.isPending;

  const handleSaveDueDay = async () => {
    const parsed = Number(draftDueDay);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 28 || isDueSaving) return;
    onError(null);
    try {
      await updateCustomerDueDay.mutateAsync({
        customerId,
        billingDueDay: parsed,
      });
      setEditingDue(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : t('billing.toast.dueDayError'));
    }
  };

  return (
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
              className="h-8 font-mono text-xs tabular-nums"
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
              onError(null);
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
              onError(null);
              setEditingDue(true);
            }}
          />
        </div>
      )}
    </div>
  );
}
