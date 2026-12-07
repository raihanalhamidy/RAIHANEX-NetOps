import { Check, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import {
  ACTION_LABELS,
  type ActionRequestItem,
  type ActionType,
} from '@/types/netops';

const ACTION_BADGE_VARIANT: Record<ActionType, BadgeVariant> = {
  kick_pppoe: 'sky',
  reboot_ont: 'amber',
  open_isolation: 'emerald',
  boost_bandwidth: 'sky',
  create_ticket: 'rose',
};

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
            Belum ada usulan aksi jaringan dari AI Copilot.
          </div>
        ) : (
          actions.map((action) => {
            const isPending = action.status === 'pending';
            const isFailed = action.status === 'failed';
            const isBusy = busyActionId === action.id;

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
                  <Badge variant={ACTION_BADGE_VARIANT[action.actionType]}>
                    {ACTION_LABELS[action.actionType]}
                  </Badge>
                  <StatusPill actionStatus={action.status} />
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {action.customer.fullName}
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    {action.customer.pppoeUsername}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{action.reason}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[10px] tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDateTime(action.createdAt)}
                  </span>

                  {isPending && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="success"
                        disabled={isBusy}
                        onClick={() => onApprove(action.id)}
                        className="whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve & Eksekusi
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={isBusy}
                        onClick={() => onReject(action.id)}
                        className="whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Reject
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
