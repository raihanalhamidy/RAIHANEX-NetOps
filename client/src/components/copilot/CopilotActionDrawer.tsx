import { AlertTriangle, Check, Loader2, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { TONE_DOT_CLASSES } from '@/config/noc-thresholds';
import { useI18n, type Locale } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { ActionRequestItem } from '@/types/netops';
import { getActionPresentation } from './actionPresentation';

function formatShortDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', {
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
  const { locale, t, formatCurrency } = useI18n();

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
    <div className="glass-panel-strong flex h-full w-80 xl:w-96 flex-col border-y-0 border-r-0 border-l border-white/[0.08]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-zinc-300">
            {t('copilot.drawer.title')}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={pendingCount > 0 ? 'amber' : 'slate'}
            className="font-mono text-[11px] tabular-nums"
          >
            {t('copilot.drawer.pendingBadge', { count: pendingCount })}
          </Badge>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('copilot.drawer.closeAria')}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] p-3 space-y-2.5">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => <Skeleton key={idx} className="h-28 w-full" />)
        ) : actions.length === 0 ? (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-white/10 bg-surface-muted/50 p-4 text-center text-xs text-zinc-400">
            {t('copilot.drawer.empty')}
          </div>
        ) : (
          actions.map((action) => {
            const isPending = action.status === 'pending';
            const isFailed = action.status === 'failed';
            const isBusy = busyActionId === action.id;
            const presentation = getActionPresentation(action.actionType, action.payload, {
              t,
              formatCurrency,
            });

            return (
              <div
                key={action.id}
                className={cn(
                  'rounded-xl border p-3.5 space-y-2.5 transition-colors',
                  isPending
                    ? 'border-amber-500/35 bg-surface-muted/90'
                    : isFailed
                      ? 'border-rose-500/35 bg-surface-muted/80'
                      : 'border-white/[0.07] bg-surface-muted/60 opacity-80'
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
                    <span className="truncate text-xs font-semibold text-zinc-100">
                      {presentation.label}
                    </span>
                  </div>
                  <StatusPill actionStatus={action.status} pulse={isPending} />
                </div>

                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    {action.customer.fullName}
                  </div>
                  <div className="font-mono text-xs tabular-nums text-zinc-400">
                    {action.customer.pppoeUsername}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-zinc-300">{action.reason}</p>

                {presentation.fields.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-white/[0.06] bg-surface-elevated/70 px-2.5 py-2">
                    {presentation.fields.map((field) => (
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
                    ))}
                  </div>
                )}

                {presentation.warning && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-300">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                      aria-hidden="true"
                    />
                    <span>{presentation.warning}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[10px] tabular-nums text-zinc-500 whitespace-nowrap">
                    {formatShortDateTime(action.createdAt, locale)}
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
                        {t('common.approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={isBusy}
                        onClick={() => onReject(action.id)}
                        className="whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('common.reject')}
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
      <aside aria-label={t('copilot.drawer.drawerAria')} className="hidden lg:flex lg:shrink-0">
        {drawerBody}
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
        <div
          className="flex-1 bg-canvas/75 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
        {drawerBody}
      </div>
    </>
  );
}
