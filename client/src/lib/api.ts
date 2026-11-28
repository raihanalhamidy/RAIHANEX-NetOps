import type {
  ActionRequestItem,
  ActionStatus,
  ApiResponse,
  BillingStatus,
  CreateCustomerPayload,
  CustomerItem,
  DashboardSummary,
  DiagnosticAlert,
  HealthStatus,
  PackageItem,
  ScenarioTag,
} from '../types/netops';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:5000/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.error ?? `Permintaan gagal (${response.status})`);
  }

  return payload.data as T;
}

export const netopsApi = {
  getHealth: () => request<HealthStatus>('/health'),

  getDashboardSummary: () => request<DashboardSummary>('/dashboard/summary'),

  getAlerts: (severity: 'all' | 'critical' | 'warning' = 'all') =>
    request<DiagnosticAlert[]>(`/alerts?severity=${severity}`),

  getPackages: () => request<PackageItem[]>('/packages'),

  getCustomers: (params?: {
    search?: string;
    scenario?: ScenarioTag | '';
    billingStatus?: BillingStatus | '';
  }) => {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.scenario) query.set('scenario', params.scenario);
    if (params?.billingStatus) query.set('billingStatus', params.billingStatus);
    const qs = query.toString();
    return request<CustomerItem[]>(`/customers${qs ? `?${qs}` : ''}`);
  },

  createCustomer: (payload: CreateCustomerPayload) =>
    request<CustomerItem>('/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  applySimulatorScenario: (customerId: string, scenario: ScenarioTag) =>
    request<CustomerItem>(`/simulator/${customerId}/scenario`, {
      method: 'PATCH',
      body: JSON.stringify({ scenario }),
    }),

  getActions: (status?: ActionStatus) =>
    request<ActionRequestItem[]>(`/actions${status ? `?status=${status}` : ''}`),

  approveAction: (actionId: string, note?: string) =>
    request<{ actionRequest: ActionRequestItem; executionResult: Record<string, unknown> }>(
      `/actions/${actionId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(note ? { note } : {}),
      }
    ),

  rejectAction: (actionId: string, note?: string) =>
    request<ActionRequestItem>(`/actions/${actionId}/reject`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    }),
};
