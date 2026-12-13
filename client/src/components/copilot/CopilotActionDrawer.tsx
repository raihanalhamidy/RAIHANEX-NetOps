import { AlertTriangle, Check, Loader2, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { TONE_DOT_CLASSES } from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';
import type { ActionRequestItem } from '@/types/netops';
import { getActionPresentation } from './actionPresentation';

function formatShortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface CopilotActionDrawerProps {
  open: boolean;
  onClose: () => void;
  isLoading: boolean;
  actions: ActionRequestItem[];
  pendingCount: number;
  busyActionId: string | null;
  onApprove: (actionId: string) => void;
  onReject: (actionId: string) => void;
}

export function CopilotActionDrawer({
  open,
  onClose,
  isLoading,
  actions,
  pendingCount,
  busyActionId,
  onApprove,
  onReject,
}: CopilotActionDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const drawerBody = (
    <div className="flex h-full w-80 xl:w-96 flex-col border-l border-slate-800/80 bg-slate-900/95 lg:bg-slate-900/50">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-slate-300">
            Action Queue (HITL)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={pendingCount > 0 ? 'amber' : 'slate'}
            className="font-mono text-[11px] tabular-nums"
          >
            {pendingCount} Pending
          </Badge>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Action Queue"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] p-3 space-y-2.5">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => <Skeleton key={idx} className="h-28 w-full" />)
        ) : actions.length === 0 ? (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
            Belum ada usulan aksi jaringan atau billing dari AI Copilot.
          </div>
        ) : (
          actions.map((action) => {
            const isPending = action.status === 'pending';
            const isFailed = action.status === 'failed';
            const isBusy = busyActionId === action.id;
            const presentation = getActionPresentation(action.actionType, action.payload);

            return (
              <div
                key={action.id}
                className={cn(
                  'rounded-xl border p-3.5 space-y-2.5 transition-colors',
                  isPending
                    ? 'border-amber-500/35 bg-slate-950/90'
                    : isFailed
                      ? 'border-rose-500/35 bg-slate-950/75'
                      : 'border-slate-800/80 bg-slate-950/50 opacity-80'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        TONE_DOT_CLASSES[presentation.variant]
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {presentation.label}
                    </span>
                  </div>
                  <StatusPill actionStatus={action.status} pulse={isPending} />
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {action.customer.fullName}
                  </div>
                  <div className="font-mono text-xs tabular-nums text-slate-400">
                    {action.customer.pppoeUsername}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{action.reason}</p>

                {presentation.fields.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-slate-800/70 bg-slate-900/60 px-2.5 py-2">
                    {presentation.fields.map((field) => (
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
                    ))}
                  </div>
                )}

                {presentation.warning && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                      aria-hidden="true"
                    />
                    <span>{presentation.warning}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[10px] tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDateTime(action.createdAt)}
                  </span>

                  {isPending && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={isBusy}
                        onClick={() => onApprove(action.id)}
                        className="whitespace-nowrap"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Setujui
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={isBusy}
                        onClick={() => onReject(action.id)}
                        className="whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Tolak
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Side Drawer */}
      <aside aria-label="Antrean persetujuan aksi jaringan" className="hidden lg:flex lg:shrink-0">
        {drawerBody}
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
        <div
          className="flex-1 bg-slate-950/75 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
        {drawerBody}
      </div>
    </>
  );
}
