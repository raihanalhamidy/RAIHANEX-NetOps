import { FileClock, Ticket } from 'lucide-react';
import { useState } from 'react';
import { parseAuditLogRow } from '@/components/audit/auditLogParser';
import { StatusPill } from '@/components/noc/StatusPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatRelativeSeconds } from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';
import type {
  AuditLogItem,
  CustomerTicketSummary,
  TicketStatus,
} from '@/types/netops';

const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; tone: 'amber' | 'crimson' | 'emerald' }
> = {
  open: { label: 'OPEN', tone: 'amber' },
  in_progress: { label: 'PROSES', tone: 'crimson' },
  resolved: { label: 'SELESAI', tone: 'emerald' },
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
  const [activeTab, setActiveTab] = useState<'tickets' | 'audit'>('tickets');

  const recentTickets = tickets.slice(0, 5);
  const recentLogs = auditLogs.slice(0, 5);

  return (
    <section aria-label="Riwayat Pelanggan" className="space-y-3">
      <div
        role="tablist"
        aria-label="Riwayat tiket dan audit log"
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
          <span>Tiket</span>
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
          <span>Audit Log</span>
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
            message="Belum ada tiket gangguan"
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
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400">
                      {formatRelativeSeconds(ticket.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <StatusPill ticketPriority={ticket.priority} />
                    <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : recentLogs.length === 0 ? (
        <EmptyState
          icon={<FileClock className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
          message="Belum ada catatan audit log"
        />
      ) : (
        <ul className="space-y-2">
          {recentLogs.map((log) => {
            const parsed = parseAuditLogRow(log);
            return (
              <li
                key={log.id}
                className="rounded-lg border border-white/[0.07] bg-surface-muted/80 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <StatusPill label={parsed.eventLabel} tone={parsed.eventTone} />
                    <span className="rounded border border-white/10 bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {parsed.actor}
                    </span>
                    {parsed.actionName && (
                      <span className="truncate font-mono text-[11px] text-accent-soft">
                        {parsed.actionName}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-400">
                    {formatRelativeSeconds(log.createdAt)}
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
