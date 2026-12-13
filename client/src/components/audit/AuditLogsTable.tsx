import { Bot, Code2, Cpu, FileClock, UserCheck } from 'lucide-react';
import {
  parseAuditLogRow,
  type AuditActor,
} from '@/components/audit/auditLogParser';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import type { AuditLogItem } from '@/types/netops';

const ACTOR_BADGE: Record<AuditActor, { variant: BadgeVariant; icon: typeof Bot }> = {
  AI: { variant: 'crimson', icon: Bot },
  Admin: { variant: 'amber', icon: UserCheck },
  System: { variant: 'slate', icon: Cpu },
};

function formatAuditTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

interface AuditLogsTableProps {
  titleId: string;
  logs: AuditLogItem[];
  isLoading: boolean;
  onInspectLog: (log: AuditLogItem) => void;
}

export function AuditLogsTable({
  titleId,
  logs,
  isLoading,
  onInspectLog,
}: AuditLogsTableProps) {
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
                Waktu
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                Event
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                Aktor
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                Aksi
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                Target
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5 text-right">
                JSON
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.06]">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-4 w-28" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-20" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-16" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-28" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-36" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-8 ml-auto" />
                  </td>
                </tr>
              ))
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4">
                  <EmptyState
                    icon={<FileClock className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
                    message="Belum ada catatan audit untuk filter yang dipilih"
                  />
                </td>
              </tr>
            ) : (
              logs.map((log, idx) => {
                const parsed = parseAuditLogRow(log);
                const actorCfg = ACTOR_BADGE[parsed.actor];
                const ActorIcon = actorCfg.icon;

                return (
                  <tr key={log.id} className="transition-colors hover:bg-white/[0.03]">
                    <th
                      scope="row"
                      className="px-3 py-2.5 font-mono text-xs font-normal tabular-nums text-zinc-300 whitespace-nowrap"
                    >
                      {formatAuditTimestamp(log.createdAt)}
                    </th>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <StatusPill label={parsed.eventLabel} tone={parsed.eventTone} />
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge variant={actorCfg.variant} className="px-2 py-0 text-[11px]">
                        <ActorIcon className="h-3 w-3" aria-hidden="true" />
                        {parsed.actor}
                      </Badge>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {parsed.actionName ? (
                        <span className="inline-flex rounded border border-white/10 bg-surface-muted/90 px-2 py-0.5 font-mono text-xs text-zinc-200">
                          {parsed.actionName}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-zinc-500">-</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5">
                      <div
                        title={parsed.targetPrimary}
                        className="max-w-[170px] truncate text-sm font-medium text-zinc-100"
                      >
                        {parsed.targetPrimary}
                      </div>
                      <div
                        title={parsed.targetSecondary}
                        className="max-w-[170px] truncate font-mono text-[11px] text-zinc-400"
                      >
                        {parsed.targetSecondary}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <IconActionButton
                        tooltipSide={idx === 0 ? 'bottom' : 'top'}
                        tooltipAlign="right"
                        icon={<Code2 className="h-4 w-4" aria-hidden="true" />}
                        label="Lihat Payload JSON"
                        onClick={() => onInspectLog(log)}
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
