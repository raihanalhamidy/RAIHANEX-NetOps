import { useQuery } from '@tanstack/react-query';
import type { InfraServiceIndicator } from '@/components/noc/InfraHealthStrip';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';

const INFRA_POLL_INTERVAL_MS = 30_000;

export function useInfraHealth() {
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: netopsApi.getHealth,
    refetchInterval: INFRA_POLL_INTERVAL_MS,
  });

  const systemStatusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: netopsApi.getSystemStatus,
    enabled: isAuthenticated,
    refetchInterval: isAuthenticated ? INFRA_POLL_INTERVAL_MS : false,
    retry: 1,
  });

  const networkMode =
    systemStatusQuery.data?.networkMode ?? healthQuery.data?.networkMode ?? 'SIMULATION';
  const isLiveMode = networkMode === 'LIVE';
  const lastSyncedAt = systemStatusQuery.data?.lastSyncedAt ?? null;

  const dbConnected = healthQuery.data?.database === 'connected';
  const dbIndicator: InfraServiceIndicator = {
    code: 'DB',
    state: healthQuery.isLoading ? 'checking' : dbConnected ? 'healthy' : 'error',
    tooltip: healthQuery.isLoading
      ? `Supabase DB: ${t('noc.infra.checking')}`
      : dbConnected
        ? `Supabase DB: ${t('noc.infra.connected')}`
        : `Supabase DB: ${t('noc.infra.offline')}`,
  };

  const mtk = systemStatusQuery.data?.mikrotik;
  const mtkIndicator: InfraServiceIndicator = {
    code: 'MTK',
    state: systemStatusQuery.isLoading
      ? 'checking'
      : mtk?.connected
        ? 'healthy'
        : isLiveMode
          ? 'error'
          : 'warning',
    tooltip: systemStatusQuery.isLoading
      ? `MikroTik: ${t('noc.infra.checking')}`
      : mtk?.connected
        ? `MikroTik ROS ${mtk.version ?? ''} · ${mtk.latencyMs}ms`.trim()
        : systemStatusQuery.isError
          ? `MikroTik: ${t('noc.infra.unavailable')}`
          : `MikroTik: ${mtk?.error ?? t('noc.infra.offline')}`,
  };

  const acs = systemStatusQuery.data?.genieacs;
  const acsIndicator: InfraServiceIndicator = {
    code: 'ACS',
    state: systemStatusQuery.isLoading
      ? 'checking'
      : acs?.connected
        ? 'healthy'
        : isLiveMode
          ? 'error'
          : 'warning',
    tooltip: systemStatusQuery.isLoading
      ? `GenieACS: ${t('noc.infra.checking')}`
      : acs?.connected
        ? `GenieACS (${acs.devicesCount ?? 0} ONT) · ${acs.latencyMs}ms`
        : systemStatusQuery.isError
          ? `GenieACS: ${t('noc.infra.unavailable')}`
          : `GenieACS: ${acs?.error ?? t('noc.infra.offline')}`,
  };

  return {
    networkMode,
    isLiveMode,
    lastSyncedAt,
    lastSyncSummary: systemStatusQuery.data?.lastSyncSummary ?? null,
    indicators: [dbIndicator, mtkIndicator, acsIndicator],
    isLoading: healthQuery.isLoading || systemStatusQuery.isLoading,
    refetch: () => {
      void healthQuery.refetch();
      void systemStatusQuery.refetch();
    },
  };
}
