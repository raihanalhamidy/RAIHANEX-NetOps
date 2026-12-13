import { AlertCircle, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { AuditJsonModal } from '@/components/audit/AuditJsonModal';
import { AuditLogsTable } from '@/components/audit/AuditLogsTable';
import { Button } from '@/components/ui/Button';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { useI18n } from '@/contexts/I18nContext';
import { useAuditLogsData } from '@/hooks/useAuditLogsData';
import { cn } from '@/lib/utils';
import type { AuditEventType, AuditLogItem } from '@/types/netops';

export function AuditLogsPage() {
  const { t } = useI18n();
  const tableTitleId = useId();
  const [eventFilter, setEventFilter] = useState<AuditEventType | ''>('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const { logs, isLoading, isError, isFetching, refresh } = useAuditLogsData(eventFilter);

  return (
    <div className="space-y-4">
      <PageHeader
        titleId={tableTitleId}
        title={t('audit.title')}
        actions={
          <>
            <div className="w-48">
              <label htmlFor="audit-event-filter" className="sr-only">
                {t('audit.filterAria')}
              </label>
              <Select
                id="audit-event-filter"
                name="event_type"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value as AuditEventType | '')}
                className="h-8 bg-surface-muted/85 text-xs"
              >
                <option value="">{t('audit.filter.all')}</option>
                <option value="tool_call">{t('audit.filter.toolCall')}</option>
                <option value="diagnosis">{t('audit.filter.diagnosis')}</option>
                <option value="action_approved">{t('audit.filter.approved')}</option>
                <option value="action_rejected">{t('audit.filter.rejected')}</option>
                <option value="action_executed">{t('audit.filter.executed')}</option>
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
              label={t('audit.action.refresh')}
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
            <span>{t('audit.loadError')}</span>
          </div>
          <Button size="sm" variant="outline" onClick={refresh}>
            {t('common.retry')}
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
