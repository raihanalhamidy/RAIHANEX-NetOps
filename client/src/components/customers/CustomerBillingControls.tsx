import { AlertCircle, Loader2, Lock, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CreateSingleInvoiceModal } from '@/components/billing/CreateSingleInvoiceModal';
import { CustomerDueDayRow } from '@/components/customers/CustomerDueDayRow';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useI18n } from '@/contexts/I18nContext';
import { useBillingMutations } from '@/hooks/useBilling';
import type { CustomerItem } from '@/types/netops';

interface CustomerBillingControlsProps {
  customer: CustomerItem;
}

export function CustomerBillingControls({ customer }: CustomerBillingControlsProps) {
  const { t } = useI18n();
  const { manualIsolate, manualRestore } = useBillingMutations();

  const currentDueDay = customer.billingDueDay ?? 10;
  const isIsolated = customer.billingStatus === 'isolated';

  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'isolate' | 'restore' | null>(null);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setSingleModalOpen(false);
    setConfirmMode(null);
    setReason('');
    setErrorMessage(null);
  }, [customer.id]);

  const isActionBusy = manualIsolate.isPending || manualRestore.isPending;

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
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        {t('billing.drawer.title')}
      </div>

      <div className="rounded-lg border border-white/[0.07] bg-surface-muted/80 p-3 space-y-2.5">
        <CustomerDueDayRow
          customerId={customer.id}
          currentDueDay={currentDueDay}
          onError={setErrorMessage}
        />

        <div className="border-t border-white/[0.07] pt-2.5">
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
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => setSingleModalOpen(true)}
              >
                {t('billing.action.createSingle')}
              </Button>

              {isIsolated ? (
                <Button
                  size="sm"
                  variant="success"
                  disabled={isActionBusy}
                  onClick={() => {
                    setErrorMessage(null);
                    setConfirmMode('restore');
                  }}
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
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('billing.action.isolate')}
                </Button>
              )}
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-rose-500/35 bg-rose-500/12 px-2.5 py-1.5 text-[11px] text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      <CreateSingleInvoiceModal
        open={singleModalOpen}
        onClose={() => setSingleModalOpen(false)}
        lockedCustomer={customer}
      />
    </section>
  );
}
