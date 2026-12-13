import { FileClock, Ticket } from 'lucide-react';
import { useState } from 'react';
import { parseAuditLogRow, type AuditActor } from '@/components/audit/auditLogParser';
import { StatusPill } from '@/components/noc/StatusPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatRelativeSeconds } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { TranslationKey } from '@/locales/id';
import {
  ACTION_LABEL_KEYS,
  type ActionType,
  type AuditLogItem,
  type CustomerTicketSummary,
  type TicketStatus,
} from '@/types/netops';

const TICKET_STATUS_META: Record<
  TicketStatus,
  { labelKey: TranslationKey; tone: 'amber' | 'crimson' | 'emerald' }
> = {
  open: { labelKey: 'customers.history.ticketStatus.open', tone: 'amber' },
  in_progress: { labelKey: 'customers.history.ticketStatus.in_progress', tone: 'crimson' },
  resolved: { labelKey: 'customers.history.ticketStatus.resolved', tone: 'emerald' },
};

const ACTOR_LABEL_KEYS: Record<AuditActor, TranslationKey> = {
  AI: 'audit.actor.ai',
  Admin: 'audit.actor.admin',
  System: 'audit.actor.system',
};

interface CustomerHistoryTabsProps {
  tickets: CustomerTicketSummary[];
  auditLogs: AuditLogItem[];
  isLoading: boolean;
}

export function CustomerHistoryTabs({
  tickets,
  auditLogs,
  isLoading,
}: CustomerHistoryTabsProps) {
  const { locale, t, formatDate } = useI18n();
  const [activeTab, setActiveTab] = useState<'tickets' | 'audit'>('tickets');

  const recentTickets = tickets.slice(0, 5);
  const recentLogs = auditLogs.slice(0, 5);

  return (
    <section aria-label={t('customers.history.sectionAria')} className="space-y-3">
      <div
        role="tablist"
        aria-label={t('customers.history.tablistAria')}
        className="grid grid-cols-2 rounded-lg border border-white/[0.08] bg-surface-muted/80 p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tickets'}
          onClick={() => setActiveTab('tickets')}
          className={cn(
            'inline-flex h-7 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors cursor-pointer',
            activeTab === 'tickets'
              ? 'border-accent/35 bg-accent/15 text-zinc-100'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          )}
        >
          <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('customers.history.tabTickets')}</span>
          <span className="font-mono text-[10px] tabular-nums text-zinc-400">
            {recentTickets.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => setActiveTab('audit')}
          className={cn(
            'inline-flex h-7 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors cursor-pointer',
            activeTab === 'audit'
              ? 'border-accent/35 bg-accent/15 text-zinc-100'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          )}
        >
          <FileClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('customers.history.tabAudit')}</span>
          <span className="font-mono text-[10px] tabular-nums text-zinc-400">
            {recentLogs.length}
          </span>
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : activeTab === 'tickets' ? (
        recentTickets.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
            message={t('customers.history.emptyTickets')}
          />
        ) : (
          <ul className="space-y-2">
            {recentTickets.map((ticket) => {
              const statusMeta = TICKET_STATUS_META[ticket.status];
              return (
                <li
                  key={ticket.id}
                  className="rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-zinc-100">
                      {ticket.title}
                    </span>
                    <span
                      title={formatDate(ticket.createdAt)}
                      className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400"
                    >
                      {formatRelativeSeconds(ticket.createdAt, locale)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <StatusPill ticketPriority={ticket.priority} />
                    <StatusPill label={t(statusMeta.labelKey)} tone={statusMeta.tone} />
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : recentLogs.length === 0 ? (
        <EmptyState
          icon={<FileClock className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
          message={t('customers.history.emptyAudit')}
        />
      ) : (
        <ul className="space-y-2">
          {recentLogs.map((log) => {
            const parsed = parseAuditLogRow(log, {
              systemFallback: t('audit.systemTarget'),
              globalFallback: t('audit.globalTarget'),
            });
            const actionLabel =
              parsed.actionName && parsed.actionName in ACTION_LABEL_KEYS
                ? t(ACTION_LABEL_KEYS[parsed.actionName as ActionType])
                : parsed.actionName;
            return (
              <li
                key={log.id}
                className="rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <StatusPill label={parsed.eventLabel} tone={parsed.eventTone} />
                    <span className="rounded border border-white/10 bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {t(ACTOR_LABEL_KEYS[parsed.actor])}
                    </span>
                    {actionLabel && (
                      <span className="truncate font-mono text-[11px] text-accent-soft">
                        {actionLabel}
                      </span>
                    )}
                  </div>
                  <span
                    title={formatDate(log.createdAt)}
                    className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400"
                  >
                    {formatRelativeSeconds(log.createdAt, locale)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
