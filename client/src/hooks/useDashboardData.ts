import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';
import { billingKeys } from './useBilling';

const DASHBOARD_POLL_MS = 15_000;

export function useDashboardData() {
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [isManualSyncing, setIsManualSyncing] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: netopsApi.getDashboardSummary,
    refetchInterval: DASHBOARD_POLL_MS,
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: () => netopsApi.getAlerts('all'),
    refetchInterval: DASHBOARD_POLL_MS,
  });

  const customersQuery = useQuery({
    queryKey: ['customers', { search: '', scenario: '', billingStatus: '' }],
    queryFn: () => netopsApi.getCustomers(),
    refetchInterval: DASHBOARD_POLL_MS,
  });

  const pendingActionsQuery = useQuery({
    queryKey: ['actions', 'pending'],
    queryFn: () => netopsApi.getActions('pending'),
    refetchInterval: DASHBOARD_POLL_MS,
  });

  const systemStatusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: netopsApi.getSystemStatus,
    refetchInterval: 30_000,
    retry: 1,
  });

  const invalidateDashboard = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['alerts'] }),
      queryClient.invalidateQueries({ queryKey: ['customers'] }),
      queryClient.invalidateQueries({ queryKey: ['actions'] }),
      queryClient.invalidateQueries({ queryKey: billingKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['tickets'] }),
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
      queryClient.invalidateQueries({ queryKey: ['system-status'] }),
      queryClient.invalidateQueries({ queryKey: ['health'] }),
    ]);
  };

  const refresh = async () => {
    if (isManualSyncing) return;
    setIsManualSyncing(true);
    try {
      if (systemStatusQuery.data?.networkMode === 'LIVE') {
        const summary = await netopsApi.triggerLiveSync();
        toast.success(
          t('dashboard.toast.liveSyncSuccess', {
            total: summary.totalCustomers,
            active: summary.activePppoeCount,
          })
        );
      }
      await invalidateDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('dashboard.toast.syncError'));
      await invalidateDashboard();
    } finally {
      setIsManualSyncing(false);
    }
  };

  const approveMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.approveAction(actionId),
    onSuccess: () => {
      toast.success(t('dashboard.toast.approveSuccess'));
      void invalidateDashboard();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('dashboard.toast.approveError'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.rejectAction(actionId),
    onSuccess: () => {
      toast.success(t('dashboard.toast.rejectSuccess'));
      void invalidateDashboard();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('dashboard.toast.rejectError'));
    },
  });

  const lastSyncedAt =
    systemStatusQuery.data?.lastSyncedAt ??
    (summaryQuery.dataUpdatedAt > 0 ? new Date(summaryQuery.dataUpdatedAt).toISOString() : null);

  const isRefreshing =
    isManualSyncing ||
    summaryQuery.isFetching ||
    alertsQuery.isFetching ||
    customersQuery.isFetching;

  const busyActionId = approveMutation.isPending
    ? (approveMutation.variables ?? null)
    : rejectMutation.isPending
      ? (rejectMutation.variables ?? null)
      : null;

  return {
    kpi: summaryQuery.data?.kpi,
    scenarioDistribution: summaryQuery.data?.distributions.scenario ?? [],
    customers: customersQuery.data ?? [],
    alerts: alertsQuery.data ?? [],
    pendingActions: pendingActionsQuery.data ?? [],
    lastSyncedAt,
    isLoadingSummary: summaryQuery.isLoading,
    isLoadingAlerts: alertsQuery.isLoading,
    isLoadingCharts: summaryQuery.isLoading || customersQuery.isLoading,
    isLoadingActions: pendingActionsQuery.isLoading,
    isRefreshing,
    busyActionId,
    refresh,
    approveAction: (id: string) => approveMutation.mutate(id),
    rejectAction: (id: string) => rejectMutation.mutate(id),
  };
}
