import type {
  BillingPackage,
  BillingSettings,
  BillingSummary,
  CreateBillingPackagePayload,
  CreateSingleInvoicePayload,
  CreateSingleInvoiceResult,
  ExtendInvoicePayload,
  ExtendInvoiceResult,
  GenerateInvoicesPayload,
  GenerateInvoicesResult,
  Invoice,
  InvoiceListFilters,
  ManualCustomerActionPayload,
  ManualIsolateResult,
  ManualRestoreResult,
  PayInvoicePayload,
  PayInvoiceResult,
  RunAutoIsolateResult,
  UpdateBillingPackagePayload,
  UpdateBillingSettingsPayload,
  UpdateDueDayResult,
  VoidInvoicePayload,
} from '@/types/billing';
import { request } from './api';

export const billingApi = {
  getSummary: (period?: string) => {
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return request<BillingSummary>(`/billing/summary${query}`);
  },

  getInvoices: (filters?: InvoiceListFilters) => {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.period) query.set('period', filters.period);
    if (filters?.customerId) query.set('customerId', filters.customerId);
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    const qs = query.toString();
    return request<Invoice[]>(`/billing/invoices${qs ? `?${qs}` : ''}`);
  },

  generateInvoices: (payload: GenerateInvoicesPayload = {}) =>
    request<GenerateInvoicesResult>('/billing/invoices/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createSingleInvoice: (payload: CreateSingleInvoicePayload) =>
    request<CreateSingleInvoiceResult>('/billing/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  payInvoice: (invoiceId: string, payload: PayInvoicePayload) =>
    request<PayInvoiceResult>(`/billing/invoices/${invoiceId}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  extendInvoice: (invoiceId: string, payload: ExtendInvoicePayload) =>
    request<ExtendInvoiceResult>(`/billing/invoices/${invoiceId}/extend`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  voidInvoice: (invoiceId: string, payload: VoidInvoicePayload = {}) =>
    request<Omit<Invoice, 'customer' | 'payments'>>(`/billing/invoices/${invoiceId}/void`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPackages: () => request<BillingPackage[]>('/billing/packages'),

  createPackage: (payload: CreateBillingPackagePayload) =>
    request<BillingPackage>('/billing/packages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePackage: (packageId: string, payload: UpdateBillingPackagePayload) =>
    request<BillingPackage>(`/billing/packages/${packageId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deletePackage: (packageId: string) =>
    request<BillingPackage>(`/billing/packages/${packageId}`, {
      method: 'DELETE',
    }),

  updateCustomerDueDay: (customerId: string, billingDueDay: number) =>
    request<UpdateDueDayResult>(`/billing/customers/${customerId}/due-day`, {
      method: 'PATCH',
      body: JSON.stringify({ billingDueDay }),
    }),

  manualIsolate: (customerId: string, payload: ManualCustomerActionPayload = {}) =>
    request<ManualIsolateResult>(`/billing/customers/${customerId}/isolate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  manualRestore: (customerId: string, payload: ManualCustomerActionPayload = {}) =>
    request<ManualRestoreResult>(`/billing/customers/${customerId}/restore`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runAutoIsolate: () =>
    request<RunAutoIsolateResult>('/billing/run-auto-isolate', {
      method: 'POST',
    }),

  getBillingSettings: () => request<BillingSettings>('/billing/settings'),

  updateBillingSettings: (payload: UpdateBillingSettingsPayload) =>
    request<BillingSettings>('/billing/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
