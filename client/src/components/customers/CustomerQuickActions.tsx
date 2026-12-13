import { Bot, Gauge, Loader2, Power, RotateCcw, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { evaluateRxPower } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import type { CustomerItem, ManualActionType } from '@/types/netops';

interface CustomerQuickActionsProps {
  customer: CustomerItem;
  onAnalyzeCustomer: (customer: CustomerItem) => void;
  onExecuteAction: (params: {
    customerId: string;
    actionType: ManualActionType;
    reason?: string;
  }) => Promise<unknown>;
  executingAction: { customerId: string; actionType: ManualActionType } | null;
}

export function CustomerQuickActions({
  customer,
  onAnalyzeCustomer,
  onExecuteAction,
  executingAction,
}: CustomerQuickActionsProps) {
  const { t } = useI18n();
  const [confirmAction, setConfirmAction] = useState<ManualActionType | null>(null);

  useEffect(() => {
    setConfirmAction(null);
  }, [customer.id]);

  useEffect(() => {
    if (!confirmAction) return;
    const timer = window.setTimeout(() => setConfirmAction(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmAction]);

  const ns = customer.networkState;
  const isBusy = executingAction !== null && executingAction.customerId === customer.id;
  const isRunning = (actionType: ManualActionType) =>
    isBusy && executingAction?.actionType === actionType;

  const isPppoeOffline = ns.pppoeStatus === 'offline';
  const isOntLos = evaluateRxPower(ns.rxPowerDbm, ns.opticalStatus).isLos;
  const isIsolated = customer.billingStatus === 'isolated';

  const handleActionClick = async (actionType: ManualActionType) => {
    if (isBusy) return;
    if (confirmAction !== actionType) {
      setConfirmAction(actionType);
      return;
    }
    setConfirmAction(null);
    try {
      await onExecuteAction({ customerId: customer.id, actionType });
    } catch {
      // Error ditangani toast pada hook mutasi
    }
  };

  return (
    <section aria-label={t('customers.quickActions.title')} className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        {t('customers.quickActions.title')}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant={confirmAction === 'kick_pppoe' ? 'danger' : 'secondary'}
          disabled={isBusy || isPppoeOffline}
          onClick={() => void handleActionClick('kick_pppoe')}
          className="justify-start"
        >
          {isRunning('kick_pppoe') ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          )}
          {confirmAction === 'kick_pppoe'
            ? t('customers.quickActions.confirmKick')
            : t('customers.quickActions.kickPppoe')}
        </Button>

        <Button
          size="sm"
          variant={confirmAction === 'reboot_ont' ? 'danger' : 'secondary'}
          disabled={isBusy || isOntLos}
          onClick={() => void handleActionClick('reboot_ont')}
          className="justify-start"
        >
          {isRunning('reboot_ont') ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Power className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
          )}
          {confirmAction === 'reboot_ont'
            ? t('customers.quickActions.confirmReboot')
            : t('customers.quickActions.rebootOnt')}
        </Button>

        {isIsolated && (
          <Button
            size="sm"
            variant={confirmAction === 'open_isolation' ? 'success' : 'secondary'}
            disabled={isBusy}
            onClick={() => void handleActionClick('open_isolation')}
            className="justify-start"
          >
            {isRunning('open_isolation') ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Unlock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            )}
            {confirmAction === 'open_isolation'
              ? t('customers.quickActions.confirmOpen')
              : t('customers.quickActions.openIsolation')}
          </Button>
        )}

        <Button
          size="sm"
          variant={confirmAction === 'boost_bandwidth' ? 'success' : 'secondary'}
          disabled={isBusy}
          onClick={() => void handleActionClick('boost_bandwidth')}
          className={isIsolated ? 'justify-start' : 'col-span-2 justify-start'}
        >
          {isRunning('boost_bandwidth') ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Gauge className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
          )}
          {confirmAction === 'boost_bandwidth'
            ? t('customers.quickActions.confirmBoost')
            : t('customers.quickActions.boostBandwidth')}
        </Button>

        <Button
          size="sm"
          variant="primary"
          disabled={isBusy}
          onClick={() => onAnalyzeCustomer(customer)}
          className="col-span-2"
        >
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          {t('customers.quickActions.analyzeCopilot')}
        </Button>
      </div>
    </section>
  );
}
