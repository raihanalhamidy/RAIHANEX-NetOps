import { RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { AuditJsonModal } from '@/components/audit/AuditJsonModal';
import { AuditLogsTable } from '@/components/audit/AuditLogsTable';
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

  const { logs, isLoading, isFetching, refresh } = useAuditLogsData(eventFilter);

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
                className="h-8 bg-slate-900/70 text-xs"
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
              tooltipAlign="right"
              icon={
                <RefreshCw
                  className={cn('h-4 w-4', isFetching && 'animate-spin text-sky-400')}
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
