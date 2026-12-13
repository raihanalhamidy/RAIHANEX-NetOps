import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Button } from '@/components/ui/Button';
import { TONE_DOT_CLASSES } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { ActionRequestItem } from '@/types/netops';
import {
  getActionPresentation,
  type ProposedActionSnapshot,
} from './actionPresentation';

interface InlineActionCardProps {
  proposal: ProposedActionSnapshot;
  liveAction?: ActionRequestItem;
  busyActionId: string | null;
  onApprove: (actionId: string) => void;
  onReject: (actionId: string) => void;
}

export function InlineActionCard({
  proposal,
  liveAction,
  busyActionId,
  onApprove,
  onReject,
}: InlineActionCardProps) {
  const { t, formatCurrency } = useI18n();
  const actionId = liveAction?.id ?? proposal.actionRequestId;
  const actionType = liveAction?.actionType ?? proposal.actionType;
  const status = liveAction?.status ?? proposal.status;
  const reason = liveAction?.reason ?? proposal.reason;
  const customerName = liveAction?.customer.fullName ?? proposal.customerName;
  const pppoeUsername = liveAction?.customer.pppoeUsername;
  const payload = liveAction?.payload ?? proposal.payload;

  const presentation = getActionPresentation(actionType, payload, { t, formatCurrency });
  const isPending = status === 'pending';
  const isFailed = status === 'failed';
  const isBusy = busyActionId === actionId;

  return (
    <div
      className={cn(
        'surface-solid rounded-xl p-3.5 space-y-2.5 transition-colors',
        presentation.warning
          ? 'border-amber-500/35'
          : isFailed
            ? 'border-rose-500/35'
            : 'border-white/10'
      )}
    >
      {/* Header: label aksi + pelanggan + maksimal 1 StatusPill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              TONE_DOT_CLASSES[presentation.variant]
            )}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-zinc-100">
            {presentation.label}
          </span>
          <span className="text-zinc-600" aria-hidden="true">
            •
          </span>
          <span className="truncate text-xs font-medium text-zinc-200">
            {customerName}
          </span>
          {pppoeUsername && (
            <span className="truncate font-mono text-[11px] tabular-nums text-zinc-400">
              {pppoeUsername}
            </span>
          )}
        </div>

        <StatusPill actionStatus={status} pulse={isPending} />
      </div>

      {/* Body: alasan + parameter ringkas + peringatan billing jika ada */}
      <div className="space-y-2">
        {reason && (
          <p className="text-xs leading-relaxed text-zinc-300">{reason}</p>
        )}

        {presentation.fields.length > 0 && (
          <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-lg border border-white/[0.06] bg-surface-muted/80 px-3 py-2 sm:grid-cols-2">
            {presentation.fields.map((field) =>
              field.fullWidth ? (
                <div
                  key={`${field.label}-${field.value}`}
                  className="sm:col-span-2 flex flex-col gap-0.5 border-t border-white/[0.06] pt-1.5 first:border-t-0 first:pt-0 text-[11px] min-w-0"
                >
                  <span className="text-zinc-400">{field.label}</span>
                  <span
                    className={cn(
                      'break-words text-left leading-relaxed text-zinc-200',
                      field.mono && 'font-mono tabular-nums'
                    )}
                  >
                    {field.value}
                  </span>
                </div>
              ) : (
                <div
                  key={`${field.label}-${field.value}`}
                  className="flex items-baseline justify-between gap-2 text-[11px] min-w-0"
                >
                  <span className="shrink-0 text-zinc-400">{field.label}</span>
                  <span
                    title={field.value}
                    className={cn(
                      'truncate text-right text-zinc-200',
                      field.mono && 'font-mono tabular-nums'
                    )}
                  >
                    {field.value}
                  </span>
                </div>
              )
            )}
          </div>
        )}

        {presentation.warning && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>{presentation.warning}</span>
          </div>
        )}
      </div>

      {/* Footer: tombol persetujuan 1-klik saat pending */}
      {isPending && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] pt-2.5">
          <Button
            size="sm"
            variant="danger"
            disabled={isBusy}
            onClick={() => onReject(actionId)}
            className="whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {t('common.reject')}
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={isBusy}
            onClick={() => onApprove(actionId)}
            className="whitespace-nowrap"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('common.approve')}
          </Button>
        </div>
      )}
    </div>
  );
}
