import { useQuery } from '@tanstack/react-query';
import { netopsApi } from '@/lib/api';
import type { AuditEventType } from '@/types/netops';

export function useAuditLogsData(eventFilter: AuditEventType | '') {
  const logsQuery = useQuery({
    queryKey: ['audit-logs', { event_type: eventFilter }],
    queryFn: () => netopsApi.getAuditLogs({ event_type: eventFilter, limit: 150 }),
    refetchInterval: 20_000,
  });

  return {
    logs: logsQuery.data ?? [],
    isLoading: logsQuery.isLoading,
    isError: logsQuery.isError,
    isFetching: logsQuery.isFetching,
    refresh: () => void logsQuery.refetch(),
  };
}
