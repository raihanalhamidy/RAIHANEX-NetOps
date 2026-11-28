import { useQuery } from '@tanstack/react-query';
import { Code2, FileClock, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import type { AuditEventType, AuditLogItem } from '@/types/netops';

const EVENT_BADGE_MAP: Record<AuditEventType, { label: string; variant: BadgeVariant }> = {
  tool_call: { label: 'Tool Call', variant: 'violet' },
  diagnosis: { label: 'Diagnosis', variant: 'amber' },
  action_approved: { label: 'Approved', variant: 'sky' },
  action_rejected: { label: 'Rejected', variant: 'rose' },
  action_executed: { label: 'Executed', variant: 'emerald' },
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AuditLogsPage() {
  const tableTitleId = useId();
  const [eventFilter, setEventFilter] = useState<AuditEventType | ''>('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const logsQuery = useQuery({
    queryKey: ['audit-logs', { event_type: eventFilter }],
    queryFn: () => netopsApi.getAuditLogs({ event_type: eventFilter, limit: 150 }),
    refetchInterval: 20_000,
  });

  const logs = logsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <FileClock className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h1 id={tableTitleId} className="text-xl font-bold tracking-tight text-slate-100">
            Audit Log AI Copilot
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-52">
            <label htmlFor="audit-event-filter" className="sr-only">
              Filter jenis event audit
            </label>
            <Select
              id="audit-event-filter"
              name="event_type"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value as AuditEventType | '')}
              className="bg-slate-900"
            >
              <option value="">Semua Event</option>
              <option value="tool_call">Tool Call</option>
              <option value="diagnosis">Diagnosis</option>
              <option value="action_approved">Action Approved</option>
              <option value="action_rejected">Action Rejected</option>
              <option value="action_executed">Action Executed</option>
            </Select>
          </div>

          <Button
            variant="outline"
            size="md"
            onClick={() => void logsQuery.refetch()}
            disabled={logsQuery.isFetching}
            className="whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 ${logsQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabel Audit Logs */}
      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={tableTitleId}
          className="netops-table-region max-h-[70vh]"
        >
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-20 bg-slate-900 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap"
                >
                  Timestamp
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Event Type
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Pelanggan
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                  Ringkasan
                </th>
                <th
                  scope="col"
                  className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-right whitespace-nowrap"
                >
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {logsQuery.isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-5 w-36" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-6 w-24" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-8 w-36" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-6 w-72" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-8 w-24 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                    Belum ada catatan audit untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const meta = EVENT_BADGE_MAP[log.eventType];
                  return (
                    <tr key={log.id} className="transition-colors hover:bg-slate-800/35">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-b border-slate-800/80 bg-slate-900 px-4 py-3.5 font-mono text-xs font-normal tabular-nums text-slate-300 whitespace-nowrap"
                      >
                        {formatDateTime(log.createdAt)}
                      </th>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 whitespace-nowrap">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 whitespace-nowrap">
                        {log.customer ? (
                          <div>
                            <div className="font-medium text-slate-100 whitespace-nowrap">
                              {log.customer.fullName}
                            </div>
                            <div className="font-mono text-xs text-slate-400 whitespace-nowrap">
                              {log.customer.pppoeUsername}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            — Sistem / Global —
                          </span>
                        )}
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 text-sm text-slate-200 max-w-md">
                        {log.summary}
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedLog(log)}
                          className="whitespace-nowrap"
                        >
                          <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Detail JSON
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Detail JSON */}
      <Dialog
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Detail Payload Audit Log"
        className="max-w-2xl"
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <Badge variant={EVENT_BADGE_MAP[selectedLog.eventType].variant}>
                {EVENT_BADGE_MAP[selectedLog.eventType].label}
              </Badge>
              <span className="font-mono tabular-nums">
                {formatDateTime(selectedLog.createdAt)}
              </span>
            </div>

            <p className="text-sm text-slate-200">{selectedLog.summary}</p>

            <pre className="max-h-96 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-emerald-300/95">
              {JSON.stringify(selectedLog.details, null, 2)}
            </pre>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <Button variant="secondary" size="sm" onClick={() => setSelectedLog(null)}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
