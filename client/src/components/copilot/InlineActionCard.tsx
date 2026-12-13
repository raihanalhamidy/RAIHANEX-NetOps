import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Button } from '@/components/ui/Button';
import { TONE_DOT_CLASSES } from '@/config/noc-thresholds';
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
  const actionId = liveAction?.id ?? proposal.actionRequestId;
  const actionType = liveAction?.actionType ?? proposal.actionType;
  const status = liveAction?.status ?? proposal.status;
  const reason = liveAction?.reason ?? proposal.reason;
  const customerName = liveAction?.customer.fullName ?? proposal.customerName;
  const pppoeUsername = liveAction?.customer.pppoeUsername;
  const payload = liveAction?.payload ?? proposal.payload;

  const presentation = getActionPresentation(actionType, payload);
  const isPending = status === 'pending';
  const isFailed = status === 'failed';
  const isBusy = busyActionId === actionId;

  return (
    <div
      className={cn(
        'rounded-xl border p-3.5 space-y-2.5 transition-colors',
        isPending
          ? 'border-amber-500/35 bg-slate-900/75'
          : isFailed
            ? 'border-rose-500/35 bg-slate-900/70'
            : 'border-slate-800/80 bg-slate-900/60'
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
          <span className="text-xs font-semibold text-slate-100">
            {presentation.label}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            •
          </span>
          <span className="truncate text-xs font-medium text-slate-200">
            {customerName}
          </span>
          {pppoeUsername && (
            <span className="truncate font-mono text-[11px] tabular-nums text-slate-400">
              {pppoeUsername}
            </span>
          )}
        </div>

        <StatusPill actionStatus={status} pulse={isPending} />
      </div>

      {/* Body: alasan + parameter ringkas + peringatan billing jika ada */}
      <div className="space-y-2">
        {reason && (
          <p className="text-xs leading-relaxed text-slate-300">{reason}</p>
        )}

        {presentation.fields.length > 0 && (
          <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-lg border border-slate-800/70 bg-slate-950/60 px-3 py-2 sm:grid-cols-2">
            {presentation.fields.map((field) =>
              field.fullWidth ? (
                <div
                  key={`${field.label}-${field.value}`}
                  className="sm:col-span-2 flex flex-col gap-0.5 border-t border-slate-800/60 pt-1.5 first:border-t-0 first:pt-0 text-[11px] min-w-0"
                >
                  <span className="text-slate-400">{field.label}</span>
                  <span
                    className={cn(
                      'break-words text-left leading-relaxed text-slate-200',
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
                  <span className="shrink-0 text-slate-400">{field.label}</span>
                  <span
                    title={field.value}
                    className={cn(
                      'truncate text-right text-slate-200',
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
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>{presentation.warning}</span>
          </div>
        )}
      </div>

      {/* Footer: tombol persetujuan 1-klik saat pending */}
      {isPending && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800/60 pt-2.5">
          <Button
            size="sm"
            variant="danger"
            disabled={isBusy}
            onClick={() => onReject(actionId)}
            className="whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Tolak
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
            Setujui
          </Button>
        </div>
      )}
    </div>
  );
}
