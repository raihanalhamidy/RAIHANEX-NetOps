import { AlertTriangle, Bot, Check, X } from 'lucide-react';
import { getActionPresentation } from '@/components/copilot/actionPresentation';
import { StatusPill } from '@/components/noc/StatusPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useI18n } from '@/contexts/I18nContext';
import type { ActionRequestItem } from '@/types/netops';

interface PendingActionsPanelProps {
  actions: ActionRequestItem[];
  isLoading: boolean;
  busyActionId: string | null;
  onApprove: (actionId: string) => void;
  onReject: (actionId: string) => void;
}

export function PendingActionsPanel({
  actions,
  isLoading,
  busyActionId,
  onApprove,
  onReject,
}: PendingActionsPanelProps) {
  const { t, formatCurrency } = useI18n();

  return (
    <SurfaceCard
      title={t('dashboard.pending.title')}
      noPadding
      actions={
        <StatusPill
          label={t('dashboard.pending.countBadge', { count: actions.length })}
          tone={actions.length > 0 ? 'amber' : 'slate'}
          pulse={actions.length > 0}
        />
      }
    >
      {isLoading ? (
        <div className="space-y-2.5 p-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : actions.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<Bot className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
            message={t('dashboard.pending.empty')}
          />
        </div>
      ) : (
        <div className="p-3 space-y-2">
          {actions.map((action, idx) => {
            const isBusy = busyActionId === action.id;
            const tooltipSide = idx === 0 ? 'bottom' : 'top';
            const presentation = getActionPresentation(action.actionType, action.payload, {
              t,
              formatCurrency,
            });
            return (
              <div
                key={action.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3.5 py-2.5 transition-colors hover:border-white/15"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill label={presentation.label} tone={presentation.variant} />
                    <span className="truncate text-sm font-semibold text-zinc-100">
                      {action.customer.fullName}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                      {action.customer.ontSn}
                    </span>
                  </div>
                  <p title={action.reason} className="truncate text-xs text-zinc-400">
                    {action.reason}
                  </p>
                  {presentation.warning && (
                    <p className="flex items-center gap-1 truncate text-[11px] text-amber-300">
                      <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
                      <span className="truncate">{presentation.warning}</span>
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <IconActionButton
                    variant="primary"
                    tooltipSide={tooltipSide}
                    icon={<Check className="h-4 w-4" aria-hidden="true" />}
                    label={t('common.approve')}
                    disabled={isBusy}
                    onClick={() => onApprove(action.id)}
                  />
                  <IconActionButton
                    variant="danger"
                    tooltipSide={tooltipSide}
                    tooltipAlign="right"
                    icon={<X className="h-4 w-4" aria-hidden="true" />}
                    label={t('common.reject')}
                    disabled={isBusy}
                    onClick={() => onReject(action.id)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
}
