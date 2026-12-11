import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { billingApi } from '@/lib/billingApi';
import type {
  CreateBillingPackagePayload,
  CreateSingleInvoicePayload,
  ExtendInvoicePayload,
  GenerateInvoicesPayload,
  InvoiceListFilters,
  ManualCustomerActionPayload,
  PayInvoicePayload,
  UpdateBillingPackagePayload,
  VoidInvoicePayload,
} from '@/types/billing';

export const billingKeys = {
  all: ['billing'] as const,
  summary: (period?: string) => ['billing', 'summary', period ?? 'all'] as const,
  invoices: (filters: InvoiceListFilters) => ['billing', 'invoices', filters] as const,
  packages: ['billing', 'packages'] as const,
};

function invalidateBillingRelated(
  queryClient: ReturnType<typeof useQueryClient>,
  customerId?: string
) {
  void queryClient.invalidateQueries({ queryKey: billingKeys.all });
  void queryClient.invalidateQueries({ queryKey: ['customers'] });
  void queryClient.invalidateQueries({ queryKey: ['packages'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  void queryClient.invalidateQueries({ queryKey: ['alerts'] });
  void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  if (customerId) {
    void queryClient.invalidateQueries({ queryKey: ['customer-detail', customerId] });
  }
}

export function useBillingSummary(period?: string) {
  return useQuery({
    queryKey: billingKeys.summary(period),
    queryFn: () => billingApi.getSummary(period),
  });
}

export function useBillingInvoices(filters: InvoiceListFilters) {
  return useQuery({
    queryKey: billingKeys.invoices(filters),
    queryFn: () => billingApi.getInvoices(filters),
  });
}

export function useBillingPackages() {
  return useQuery({
    queryKey: billingKeys.packages,
    queryFn: () => billingApi.getPackages(),
  });
}

export function useCreateSingleInvoice() {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  return useMutation({
    mutationFn: (payload: CreateSingleInvoicePayload) => billingApi.createSingleInvoice(payload),
    onSuccess: (res) => {
      toast.success(
        t('billing.toast.createSingleSuccess', {
          invoice: res.invoice.invoiceNumber,
        })
      );
      invalidateBillingRelated(queryClient, res.invoice.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.createSingleError'));
    },
  });
}

export function useBillingMutations() {
  const queryClient = useQueryClient();
  const { t, formatDate } = useI18n();

  const generateInvoices = useMutation({
    mutationFn: (payload: GenerateInvoicesPayload = {}) => billingApi.generateInvoices(payload),
    onSuccess: (res) => {
      toast.success(
        t('billing.toast.generateSuccess', {
          created: res.createdCount,
          skipped: res.skippedCount,
        })
      );
      invalidateBillingRelated(queryClient);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.generateError'));
    },
  });

  const payInvoice = useMutation({
    mutationFn: ({ invoiceId, payload }: { invoiceId: string; payload: PayInvoicePayload }) =>
      billingApi.payInvoice(invoiceId, payload),
    onSuccess: (res) => {
      const msgKey = res.autoRestored
        ? 'billing.toast.payRestored'
        : 'billing.toast.paySuccess';
      toast.success(t(msgKey, { invoice: res.invoice.invoiceNumber }));
      invalidateBillingRelated(queryClient, res.invoice.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.payError'));
    },
  });

  const extendInvoice = useMutation({
    mutationFn: ({
      invoiceId,
      payload,
    }: {
      invoiceId: string;
      payload: ExtendInvoicePayload;
    }) => billingApi.extendInvoice(invoiceId, payload),
    onSuccess: (res) => {
      const formatted = formatDate(res.newDueDate);
      const msgKey = res.autoRestored
        ? 'billing.toast.extendRestored'
        : 'billing.toast.extendSuccess';
      toast.success(
        t(msgKey, { invoice: res.invoice.invoiceNumber, date: formatted })
      );
      invalidateBillingRelated(queryClient, res.invoice.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.extendError'));
    },
  });

  const voidInvoice = useMutation({
    mutationFn: ({
      invoiceId,
      payload = {},
    }: {
      invoiceId: string;
      payload?: VoidInvoicePayload;
    }) => billingApi.voidInvoice(invoiceId, payload),
    onSuccess: (res) => {
      toast.success(t('billing.toast.voidSuccess', { invoice: res.invoiceNumber }));
      invalidateBillingRelated(queryClient, res.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.voidError'));
    },
  });

  const createPackage = useMutation({
    mutationFn: (payload: CreateBillingPackagePayload) => billingApi.createPackage(payload),
    onSuccess: (pkg) => {
      toast.success(t('billing.toast.pkgCreateSuccess', { name: pkg.name }));
      invalidateBillingRelated(queryClient);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.pkgCreateError'));
    },
  });

  const updatePackage = useMutation({
    mutationFn: ({
      packageId,
      payload,
    }: {
      packageId: string;
      payload: UpdateBillingPackagePayload;
    }) => billingApi.updatePackage(packageId, payload),
    onSuccess: (pkg) => {
      toast.success(t('billing.toast.pkgUpdateSuccess', { name: pkg.name }));
      invalidateBillingRelated(queryClient);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.pkgUpdateError'));
    },
  });

  const deletePackage = useMutation({
    mutationFn: (packageId: string) => billingApi.deletePackage(packageId),
    onSuccess: (pkg) => {
      toast.success(t('billing.toast.pkgDeleteSuccess', { name: pkg.name }));
      invalidateBillingRelated(queryClient);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.pkgDeleteError'));
    },
  });

  const updateCustomerDueDay = useMutation({
    mutationFn: ({
      customerId,
      billingDueDay,
    }: {
      customerId: string;
      billingDueDay: number;
    }) => billingApi.updateCustomerDueDay(customerId, billingDueDay),
    onSuccess: (res) => {
      toast.success(t('billing.toast.dueDaySuccess', { day: res.billingDueDay }));
      invalidateBillingRelated(queryClient, res.id);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.dueDayError'));
    },
  });

  const manualIsolate = useMutation({
    mutationFn: ({
      customerId,
      payload = {},
    }: {
      customerId: string;
      payload?: ManualCustomerActionPayload;
    }) => billingApi.manualIsolate(customerId, payload),
    onSuccess: (res) => {
      toast.success(t('billing.toast.isolateSuccess', { name: res.fullName }));
      invalidateBillingRelated(queryClient, res.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.isolateError'));
    },
  });

  const manualRestore = useMutation({
    mutationFn: ({
      customerId,
      payload = {},
    }: {
      customerId: string;
      payload?: ManualCustomerActionPayload;
    }) => billingApi.manualRestore(customerId, payload),
    onSuccess: (res) => {
      toast.success(t('billing.toast.restoreSuccess', { name: res.fullName }));
      invalidateBillingRelated(queryClient, res.customerId);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.restoreError'));
    },
  });

  const runAutoIsolate = useMutation({
    mutationFn: () => billingApi.runAutoIsolate(),
    onSuccess: (res) => {
      if (res.failedCount > 0) {
        toast.warning(
          t('billing.toast.autoIsolatePartial', {
            overdue: res.markedOverdueCount,
            isolated: res.isolatedCount,
            failed: res.failedCount,
          })
        );
      } else {
        toast.success(
          t('billing.toast.autoIsolateSuccess', {
            overdue: res.markedOverdueCount,
            isolated: res.isolatedCount,
          })
        );
      }
      invalidateBillingRelated(queryClient);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('billing.toast.autoIsolateError'));
    },
  });

  return {
    generateInvoices,
    payInvoice,
    extendInvoice,
    voidInvoice,
    createPackage,
    updatePackage,
    deletePackage,
    updateCustomerDueDay,
    manualIsolate,
    manualRestore,
    runAutoIsolate,
  };
}
