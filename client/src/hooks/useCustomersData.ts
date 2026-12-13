import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';
import {
  SCENARIO_LABEL_KEYS,
  type CreateCustomerPayload,
  type ManualActionType,
  type ScenarioTag,
} from '@/types/netops';

export function useCustomerDetail(customerId: string | null) {
  return useQuery({
    queryKey: ['customer-detail', customerId],
    queryFn: () => netopsApi.getCustomerById(customerId!),
    enabled: Boolean(customerId),
  });
}

export function useCustomersData(filters: {
  search: string;
  scenario: ScenarioTag | '';
}) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: netopsApi.getHealth,
    refetchInterval: 30_000,
  });

  const isLiveMode = healthQuery.data?.networkMode === 'LIVE';

  const customersQuery = useQuery({
    queryKey: [
      'customers',
      { search: filters.search, scenario: filters.scenario, billingStatus: '' },
    ],
    queryFn: () =>
      netopsApi.getCustomers({
        search: filters.search,
        scenario: filters.scenario,
      }),
    refetchInterval: isLiveMode ? 15_000 : false,
  });

  const packagesQuery = useQuery({
    queryKey: ['packages'],
    queryFn: netopsApi.getPackages,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['system-status'] });
  };

  const syncMutation = useMutation({
    mutationFn: netopsApi.triggerLiveSync,
    onSuccess: (summary) => {
      toast.success(
        t('customers.toast.syncSuccess', {
          total: summary.totalCustomers,
          imported: summary.importedCount,
          updated: summary.updatedCount,
        })
      );
      invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : t('customers.toast.syncError')
      );
    },
  });

  const scenarioMutation = useMutation({
    mutationFn: ({ customerId, scenario }: { customerId: string; scenario: ScenarioTag }) =>
      netopsApi.applySimulatorScenario(customerId, scenario),
    onSuccess: (updated) => {
      toast.success(
        t('customers.toast.scenarioSuccess', {
          name: updated.fullName,
          scenario: t(SCENARIO_LABEL_KEYS[updated.networkState.scenarioTag]),
        })
      );
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('customers.toast.scenarioError'));
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateCustomerPayload) => netopsApi.createCustomer(payload),
    onSuccess: (created) => {
      toast.success(t('customers.toast.createSuccess', { name: created.fullName }));
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('customers.toast.createError'));
    },
  });

  const executeActionMutation = useMutation({
    mutationFn: ({
      customerId,
      actionType,
      reason,
    }: {
      customerId: string;
      actionType: ManualActionType;
      reason?: string;
    }) => netopsApi.executeCustomerAction(customerId, { actionType, reason }),
    onSuccess: (res) => {
      toast.success(res.message);
      queryClient.setQueryData(['customer-detail', res.customer.id], res.customer);
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
      void queryClient.invalidateQueries({ queryKey: ['customer-detail', res.customer.id] });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
    onError: (err, variables) => {
      toast.error(
        err instanceof Error ? err.message : t('customers.toast.actionError')
      );
      void queryClient.invalidateQueries({
        queryKey: ['customer-detail', variables.customerId],
      });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });

  return {
    isLiveMode,
    customers: customersQuery.data ?? [],
    packages: packagesQuery.data ?? [],
    isLoading: customersQuery.isLoading,
    isError: customersQuery.isError,
    isSyncing: syncMutation.isPending,
    isCreating: createMutation.isPending,
    simulatingCustomerId: scenarioMutation.isPending
      ? (scenarioMutation.variables?.customerId ?? null)
      : null,
    executingAction: executeActionMutation.isPending
      ? {
          customerId: executeActionMutation.variables.customerId,
          actionType: executeActionMutation.variables.actionType,
        }
      : null,
    refetch: () => void customersQuery.refetch(),
    triggerSync: () => syncMutation.mutate(),
    applyScenario: (customerId: string, scenario: ScenarioTag) =>
      scenarioMutation.mutate({ customerId, scenario }),
    createCustomer: createMutation.mutateAsync,
    executeCustomerAction: executeActionMutation.mutateAsync,
  };
}
