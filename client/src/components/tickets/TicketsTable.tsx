import { Bot, Eye, Ticket as TicketIcon, User } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useI18n, type Locale } from '@/contexts/I18nContext';
import type { TicketItem, TicketStatus } from '@/types/netops';

function formatCompactTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleTimeString(locale === 'id' ? 'id-ID' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface TicketsTableProps {
  titleId: string;
  tickets: TicketItem[];
  isLoading: boolean;
  updatingTicketId: string | null;
  onSelectTicket: (ticketId: string) => void;
  onStatusChange: (ticketId: string, status: TicketStatus) => void;
}

export function TicketsTable({
  titleId,
  tickets,
  isLoading,
  updatingTicketId,
  onSelectTicket,
  onStatusChange,
}: TicketsTableProps) {
  const { locale, t, formatDate } = useI18n();

  return (
    <SurfaceCard noPadding className="overflow-hidden">
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={titleId}
        className="overflow-x-auto xl:overflow-x-visible"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-surface-muted/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <tr>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.ticket')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.customer')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.priority')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.source')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.status')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('tickets.col.createdAt')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5 text-right">
                {t('tickets.col.actions')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.06]">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-52" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-32" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-16" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-14" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-28" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-4 w-24" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-8 ml-auto" />
                  </td>
                </tr>
              ))
            ) : tickets.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-4">
                  <EmptyState
                    icon={<TicketIcon className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
                    message={t('tickets.empty')}
                  />
                </td>
              </tr>
            ) : (
              tickets.map((ticket, idx) => {
                const isUpdating = updatingTicketId === ticket.id;

                return (
                  <tr
                    key={ticket.id}
                    className="transition-colors hover:bg-white/[0.03]"
                  >
                    <th scope="row" className="px-3 py-2.5 font-normal">
                      <button
                        type="button"
                        onClick={() => onSelectTicket(ticket.id)}
                        className="block max-w-[240px] truncate text-left text-sm font-medium text-zinc-100 transition-colors hover:text-accent-soft focus-visible:outline-2 focus-visible:outline-accent-soft rounded cursor-pointer"
                        title={ticket.title}
                      >
                        {ticket.title}
                      </button>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                        #{ticket.id.slice(0, 8)}
                      </div>
                    </th>

                    <td className="px-3 py-2.5">
                      <div
                        title={ticket.customer.fullName}
                        className="max-w-[140px] truncate text-sm font-medium text-zinc-100"
                      >
                        {ticket.customer.fullName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
                        {ticket.customer.ontSn}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <StatusPill ticketPriority={ticket.priority} />
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {ticket.createdBy === 'ai' ? (
                        <Badge variant="crimson" className="px-2 py-0 text-[11px]">
                          <Bot className="h-3 w-3" aria-hidden="true" />
                          {t('tickets.source.ai')}
                        </Badge>
                      ) : (
                        <Badge variant="slate" className="px-2 py-0 text-[11px]">
                          <User className="h-3 w-3" aria-hidden="true" />
                          {t('tickets.source.manual')}
                        </Badge>
                      )}
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Select
                        aria-label={t('tickets.statusSelectAria', { title: ticket.title })}
                        value={ticket.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          onStatusChange(ticket.id, e.target.value as TicketStatus)
                        }
                        className="h-8 w-32 bg-surface-muted/90 text-xs"
                      >
                        <option value="open">{t('tickets.status.open')}</option>
                        <option value="in_progress">{t('tickets.status.in_progress')}</option>
                        <option value="resolved">{t('tickets.status.resolved')}</option>
                      </Select>
                    </td>

                    <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-zinc-400 whitespace-nowrap">
                      {formatDate(ticket.createdAt)}, {formatCompactTime(ticket.createdAt, locale)}
                    </td>

                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <IconActionButton
                        tooltipSide={idx === 0 ? 'bottom' : 'top'}
                        tooltipAlign="right"
                        icon={<Eye className="h-4 w-4" aria-hidden="true" />}
                        label={t('tickets.action.viewDetail')}
                        onClick={() => onSelectTicket(ticket.id)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </SurfaceCard>
  );
}
