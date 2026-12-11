import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { billingApi } from '@/lib/billingApi';
import type { UpdateBillingSettingsPayload } from '@/types/billing';

export const billingSettingsKey = ['billing', 'settings'] as const;

export function useBillingSettings() {
  return useQuery({
    queryKey: billingSettingsKey,
    queryFn: () => billingApi.getBillingSettings(),
  });
}

export function useUpdateBillingSettings() {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  return useMutation({
    mutationFn: (payload: UpdateBillingSettingsPayload) =>
      billingApi.updateBillingSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(billingSettingsKey, updated);
      void queryClient.invalidateQueries({ queryKey: billingSettingsKey });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      toast.success(t('billing.settings.toastSaveSuccess'));
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : t('billing.settings.toastSaveError')
      );
    },
  });
}
