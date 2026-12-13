import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';

const SYSTEM_STATUS_POLL_MS = 30_000;

export function useSystemSettings() {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const statusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: netopsApi.getSystemStatus,
    refetchInterval: SYSTEM_STATUS_POLL_MS,
  });

  const invalidateSystemQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['health'] });
    void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const modeMutation = useMutation({
    mutationFn: (mode: 'LIVE' | 'SIMULATION') => netopsApi.setSystemMode(mode),
    onSuccess: (res) => {
      if (res.networkMode === 'LIVE') {
        if (res.syncError) {
          toast.warning(
            t('settings.toast.modeLiveSyncWarning', { error: res.syncError })
          );
        } else if (res.syncSummary) {
          toast.success(
            t('settings.toast.modeLiveWithSync', {
              total: res.syncSummary.totalCustomers,
              imported: res.syncSummary.importedCount,
            })
          );
        } else {
          toast.success(t('settings.toast.modeLive'));
        }
      } else {
        toast.success(t('settings.toast.modeSim'));
      }
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('settings.toast.modeError'));
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: netopsApi.testSystemConnection,
    onSuccess: (res) => {
      if (res.allConnected) {
        toast.success(
          t('settings.toast.testSuccess', {
            mtkMs: res.mikrotik.latencyMs,
            acsMs: res.genieacs.latencyMs,
          })
        );
      } else {
        toast.error(t('settings.toast.testPartialError'));
      }
      void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('settings.toast.testError'));
    },
  });

  const syncMutation = useMutation({
    mutationFn: netopsApi.triggerLiveSync,
    onSuccess: (summary) => {
      toast.success(
        t('settings.toast.syncSuccess', {
          total: summary.totalCustomers,
          imported: summary.importedCount,
          updated: summary.updatedCount,
        })
      );
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('settings.toast.syncError'));
    },
  });

  const status = statusQuery.data;
  const activeMode = status?.networkMode ?? 'SIMULATION';
  const mikrotik = testConnectionMutation.data?.mikrotik ?? status?.mikrotik;
  const genieacs = testConnectionMutation.data?.genieacs ?? status?.genieacs;

  return {
    status,
    activeMode,
    mikrotik,
    genieacs,
    isLoading: statusQuery.isLoading,
    isChangingMode: modeMutation.isPending,
    isTestingConnection: testConnectionMutation.isPending,
    isSyncing: syncMutation.isPending,
    setMode: (mode: 'LIVE' | 'SIMULATION') => {
      if (activeMode !== mode) {
        modeMutation.mutate(mode);
      }
    },
    testConnection: () => testConnectionMutation.mutate(),
    triggerSync: () => syncMutation.mutate(),
  };
}
