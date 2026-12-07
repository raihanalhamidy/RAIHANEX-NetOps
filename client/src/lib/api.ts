import type {
  ActionRequestItem,
  ActionStatus,
  ApiResponse,
  AuditEventType,
  AuditLogItem,
  BillingStatus,
  ChatSessionItem,
  ChatSessionMessagesResponse,
  CreateCustomerPayload,
  CreateTicketPayload,
  CustomerDetailItem,
  CustomerItem,
  DashboardSummary,
  DiagnosticAlert,
  ExecuteManualActionPayload,
  ExecuteManualActionResponse,
  HealthStatus,
  LiveSyncSummary,
  LoginPayload,
  LoginResponse,
  MeResponse,
  PackageItem,
  ScenarioTag,
  SetSystemModeResponse,
  SystemStatusResponse,
  TestConnectionResponse,
  TicketItem,
  TicketPriority,
  TicketStatus,
  ToolInvocationItem,
  UpdateTicketPayload,
} from '../types/netops';
import { getAuthToken, notifyUnauthorized } from './auth';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:5000/api';

function buildAuthHeaders(extraHeaders?: HeadersInit): Headers {
  const headers = new Headers(extraHeaders);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: buildAuthHeaders(init?.headers),
  });

  if (response.status === 401 && path !== '/auth/login') {
    notifyUnauthorized();
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.error ?? `Permintaan gagal (${response.status})`);
  }

  return payload.data as T;
}

export interface StreamChatCallbacks {
  sessionId?: string;
  message: string;
  onSessionId?: (sessionId: string) => void;
  onTextDelta?: (delta: string) => void;
  onToolUpdate?: (invocation: ToolInvocationItem) => void;
  onStreamError?: (errorText: string) => void;
}

export const netopsApi = {
  login: (payload: LoginPayload) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<MeResponse>('/auth/me'),

  logout: () =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),

  getHealth: () => request<HealthStatus>('/health'),

  getSystemStatus: () => request<SystemStatusResponse>('/system/status'),

  setSystemMode: (mode: 'LIVE' | 'SIMULATION') =>
    request<SetSystemModeResponse>('/system/mode', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  testSystemConnection: () =>
    request<TestConnectionResponse>('/system/test-connection', {
      method: 'POST',
    }),

  triggerLiveSync: () =>
    request<LiveSyncSummary>('/system/sync', {
      method: 'POST',
    }),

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

  getCustomerById: (customerId: string) =>
    request<CustomerDetailItem>(`/customers/${customerId}`),

  executeCustomerAction: (customerId: string, payload: ExecuteManualActionPayload) =>
    request<ExecuteManualActionResponse>(`/customers/${customerId}/execute-action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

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

  getTickets: (params?: { status?: TicketStatus | ''; priority?: TicketPriority | '' }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.priority) query.set('priority', params.priority);
    const qs = query.toString();
    return request<TicketItem[]>(`/tickets${qs ? `?${qs}` : ''}`);
  },

  createTicket: (payload: CreateTicketPayload) =>
    request<TicketItem>('/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTicket: (ticketId: string, payload: UpdateTicketPayload) =>
    request<TicketItem>(`/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAuditLogs: (params?: { event_type?: AuditEventType | ''; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.event_type) query.set('event_type', params.event_type);
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<AuditLogItem[]>(`/audit-logs${qs ? `?${qs}` : ''}`);
  },

  getChatSessions: () => request<ChatSessionItem[]>('/chat/sessions'),

  createChatSession: (title?: string) =>
    request<ChatSessionItem>('/chat/sessions', {
      method: 'POST',
      body: JSON.stringify(title ? { title } : {}),
    }),

  getChatSessionMessages: (sessionId: string) =>
    request<ChatSessionMessagesResponse>(`/chat/sessions/${sessionId}/messages`),

  deleteChatSession: (sessionId: string) =>
    request<ChatSessionItem>(`/chat/sessions/${sessionId}`, {
      method: 'DELETE',
    }),

  streamChat: async ({
    sessionId,
    message,
    onSessionId,
    onTextDelta,
    onToolUpdate,
    onStreamError,
  }: StreamChatCallbacks): Promise<string | undefined> => {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: JSON.stringify({
        ...(sessionId ? { sessionId } : {}),
        message,
        stream: true,
      }),
    });

    if (response.status === 401) {
      notifyUnauthorized();
    }

    const resolvedSessionId = response.headers.get('X-Session-Id') ?? sessionId;
    if (resolvedSessionId) {
      onSessionId?.(resolvedSessionId);
    }

    if (!response.ok) {
      const errPayload = (await response.json().catch(() => null)) as ApiResponse<unknown> | null;
      throw new Error(errPayload?.error ?? `Gagal menghubungi AI Copilot (${response.status})`);
    }

    if (!response.body) {
      throw new Error('Response stream tidak tersedia.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const toolMap = new Map<string, ToolInvocationItem>();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;

        try {
          const chunk = JSON.parse(dataStr) as {
            type?: string;
            delta?: string;
            toolCallId?: string;
            toolName?: string;
            input?: unknown;
            output?: unknown;
            errorText?: string;
          };

          if (chunk.type === 'text-delta' && typeof chunk.delta === 'string') {
            onTextDelta?.(chunk.delta);
          } else if (
            chunk.type === 'tool-input-start' &&
            chunk.toolCallId &&
            chunk.toolName
          ) {
            const entry: ToolInvocationItem = {
              toolCallId: chunk.toolCallId,
              toolName: chunk.toolName,
            };
            toolMap.set(chunk.toolCallId, entry);
            onToolUpdate?.(entry);
          } else if (
            chunk.type === 'tool-input-available' &&
            chunk.toolCallId &&
            chunk.toolName
          ) {
            const existing = toolMap.get(chunk.toolCallId);
            const entry: ToolInvocationItem = {
              toolCallId: chunk.toolCallId,
              toolName: chunk.toolName,
              input: chunk.input,
              output: existing?.output,
            };
            toolMap.set(chunk.toolCallId, entry);
            onToolUpdate?.(entry);
          } else if (chunk.type === 'tool-output-available' && chunk.toolCallId) {
            const existing = toolMap.get(chunk.toolCallId);
            if (existing) {
              const updated: ToolInvocationItem = {
                ...existing,
                output: chunk.output,
              };
              toolMap.set(chunk.toolCallId, updated);
              onToolUpdate?.(updated);
            }
          } else if (chunk.type === 'error' && chunk.errorText) {
            onStreamError?.(chunk.errorText);
          }
        } catch {
          // Abaikan chunk SSE non-JSON yang terpotong
        }
      }
    }

    return resolvedSessionId;
  },
};
