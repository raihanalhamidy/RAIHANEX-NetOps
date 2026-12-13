import { AlertCircle, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { AuditJsonModal } from '@/components/audit/AuditJsonModal';
import { AuditLogsTable } from '@/components/audit/AuditLogsTable';
import { Button } from '@/components/ui/Button';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { useAuditLogsData } from '@/hooks/useAuditLogsData';
import { cn } from '@/lib/utils';
import type { AuditEventType, AuditLogItem } from '@/types/netops';

export function AuditLogsPage() {
  const tableTitleId = useId();
  const [eventFilter, setEventFilter] = useState<AuditEventType | ''>('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const { logs, isLoading, isError, isFetching, refresh } = useAuditLogsData(eventFilter);

  return (
    <div className="space-y-4">
      <PageHeader
        titleId={tableTitleId}
        title="Audit Log AI"
        actions={
          <>
            <div className="w-48">
              <label htmlFor="audit-event-filter" className="sr-only">
                Filter jenis event audit
              </label>
              <Select
                id="audit-event-filter"
                name="event_type"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value as AuditEventType | '')}
                className="h-8 bg-surface-muted/85 text-xs"
              >
                <option value="">Semua Event</option>
                <option value="tool_call">Tool Call / Proposed</option>
                <option value="diagnosis">Diagnosis</option>
                <option value="action_approved">Approved</option>
                <option value="action_rejected">Rejected</option>
                <option value="action_executed">Executed</option>
              </Select>
            </div>

            <IconActionButton
              tooltipSide="bottom"
              tooltipAlign="right"
              icon={
                <RefreshCw
                  className={cn('h-4 w-4', isFetching && 'animate-spin text-accent-soft')}
                  aria-hidden="true"
                />
              }
              label="Refresh Audit Log"
              disabled={isFetching}
              onClick={refresh}
            />
          </>
        }
      />

      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>Gagal memuat catatan audit log.</span>
          </div>
          <Button size="sm" variant="outline" onClick={refresh}>
            Coba Lagi
          </Button>
        </div>
      )}

      <AuditLogsTable
        titleId={tableTitleId}
        logs={logs}
        isLoading={isLoading}
        onInspectLog={setSelectedLog}
      />

      <AuditJsonModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
