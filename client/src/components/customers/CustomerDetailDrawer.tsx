import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { CustomerBillingControls } from '@/components/customers/CustomerBillingControls';
import { CustomerHistoryTabs } from '@/components/customers/CustomerHistoryTabs';
import { CustomerQuickActions } from '@/components/customers/CustomerQuickActions';
import { RamUsageBar } from '@/components/noc/RamUsageBar';
import { RxPowerBadge } from '@/components/noc/RxPowerBadge';
import { StatusPill } from '@/components/noc/StatusPill';
import { formatUptimeCompact } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { useCustomerDetail } from '@/hooks/useCustomersData';
import type { CustomerItem, ManualActionType, PppoeStatus } from '@/types/netops';

const PPPOE_PILL: Record<PppoeStatus, { label: string; tone: 'emerald' | 'slate' | 'amber' }> = {
  online: { label: 'ONLINE', tone: 'emerald' },
  offline: { label: 'OFFLINE', tone: 'slate' },
  stuck: { label: 'STUCK', tone: 'amber' },
};

interface CustomerDetailDrawerProps {
  customer: CustomerItem | null;
  onClose: () => void;
  onAnalyzeCustomer: (customer: CustomerItem) => void;
  onExecuteAction: (params: {
    customerId: string;
    actionType: ManualActionType;
    reason?: string;
  }) => Promise<unknown>;
  executingAction: { customerId: string; actionType: ManualActionType } | null;
}

export function CustomerDetailDrawer({
  customer,
  onClose,
  onAnalyzeCustomer,
  onExecuteAction,
  executingAction,
}: CustomerDetailDrawerProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const detailQuery = useCustomerDetail(customer?.id ?? null);
  const activeCustomer = detailQuery.data ?? customer;
  const open = Boolean(customer);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss untuk browser tanpa HTMLDialogElement.prototype.closedBy
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dialog.close();
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  const ns = activeCustomer?.networkState;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="noc-drawer ml-auto mr-0 my-0 h-dvh max-h-none w-full max-w-md border-l border-slate-800 bg-slate-950 p-0 text-slate-100 shadow-2xl open:flex open:flex-col"
    >
      {activeCustomer && ns && (
        <>
          <header className="flex items-start justify-between gap-3 border-b border-slate-800/80 px-4 py-3.5">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-baseline gap-2">
                <h1 id={titleId} className="truncate text-base font-semibold text-slate-100">
                  {activeCustomer.fullName}
                </h1>
                <span className="shrink-0 font-mono text-xs text-slate-400">
                  {activeCustomer.package.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPill scenario={ns.scenarioTag} />
                <StatusPill billingStatus={activeCustomer.billingStatus} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={t('common.closeDrawer')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {/* Grid Telemetri Live 2x2 */}
            <section aria-label="Telemetri Live" className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  PPPoE
                </div>
                <div
                  className="mt-1 truncate font-mono text-xs text-slate-100"
                  title={activeCustomer.pppoeUsername}
                >
                  {activeCustomer.pppoeUsername}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <StatusPill
                    label={PPPOE_PILL[ns.pppoeStatus].label}
                    tone={PPPOE_PILL[ns.pppoeStatus].tone}
                  />
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {formatUptimeCompact(ns.uptimeSeconds)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  ONT SN
                </div>
                <div className="mt-1 truncate font-mono text-xs tabular-nums text-slate-100">
                  {activeCustomer.ontSn}
                </div>
                <div className="mt-1.5">
                  <RxPowerBadge rxPowerDbm={ns.rxPowerDbm} opticalStatus={ns.opticalStatus} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  RAM ONT
                </div>
                <div className="mt-2">
                  <RamUsageBar usagePct={ns.ontRamUsagePct} className="w-full" />
                </div>
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Trafik
                </div>
                <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-slate-100">
                  {Number(ns.currentTrafficMbps).toFixed(1)} / {activeCustomer.package.speedMbps} Mbps
                </div>
              </div>
            </section>

            <CustomerBillingControls customer={activeCustomer} />

            <CustomerQuickActions
              customer={activeCustomer}
              onAnalyzeCustomer={(target) => {
                dialogRef.current?.close();
                onAnalyzeCustomer(target);
              }}
              onExecuteAction={onExecuteAction}
              executingAction={executingAction}
            />

            <CustomerHistoryTabs
              tickets={detailQuery.data?.tickets ?? []}
              auditLogs={detailQuery.data?.auditLogs ?? []}
              isLoading={detailQuery.isLoading}
            />
          </div>
        </>
      )}
    </dialog>
  );
}
