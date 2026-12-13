import type { TranslationKey } from '@/locales/id';

export type BillingStatus = 'paid' | 'unpaid' | 'isolated';
export type PppoeStatus = 'online' | 'offline' | 'stuck';
export type OpticalStatus = 'online' | 'los' | 'dying_gasp';
export type ScenarioTag =
  | 'normal'
  | 'isolated'
  | 'pppoe_stuck'
  | 'ont_hang'
  | 'high_attenuation'
  | 'los'
  | 'dying_gasp'
  | 'bandwidth_full'
  | 'offline';

export type ManualActionType =
  | 'kick_pppoe'
  | 'reboot_ont'
  | 'open_isolation'
  | 'boost_bandwidth';

export type BillingActionType =
  | 'isolate_customer'
  | 'extend_due_date'
  | 'create_single_invoice'
  | 'pay_invoice';

export type ActionType = ManualActionType | 'create_ticket' | BillingActionType;

export type UserRole = 'admin' | 'operator';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export type ActionStatus = 'pending' | 'approved' | 'rejected' | 'executed' | 'failed';
export type ActionRequestStatus = ActionStatus;
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'in_progress' | 'resolved';
export type AuditEventType =
  | 'tool_call'
  | 'diagnosis'
  | 'action_approved'
  | 'action_rejected'
  | 'action_executed';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface HealthStatus {
  status: string;
  database: string;
  networkMode: 'SIMULATION' | 'LIVE';
  geminiConfigured: boolean;
  geminiModel: string;
  timestamp: string;
}

export interface PackageItem {
  id: string;
  name: string;
  speedMbps: number;
  price: number;
  createdAt: string;
}

export interface NetworkState {
  id: string;
  customerId: string;
  pppoeStatus: PppoeStatus;
  opticalStatus: OpticalStatus;
  rxPowerDbm: number | null;
  ontRamUsagePct: number;
  currentTrafficMbps: number;
  uptimeSeconds: number;
  scenarioTag: ScenarioTag;
  updatedAt: string;
}

export interface DiagnosticAlert {
  customerId: string;
  fullName: string;
  pppoeUsername: string;
  ontSn: string;
  packageName: string;
  speedMbps: number;
  billingStatus: BillingStatus;
  pppoeStatus: PppoeStatus;
  opticalStatus: OpticalStatus;
  rxPowerDbm: number | null;
  ontRamUsagePct: number;
  currentTrafficMbps: number;
  trafficUtilizationPct: number;
  uptimeSeconds: number;
  scenarioTag: ScenarioTag;
  severity: 'critical' | 'warning';
  issueTitle: string;
  diagnosisHint: string;
  recommendedAction: string;
  updatedAt: string;
}

export interface CustomerItem {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  packageId: string;
  pppoeUsername: string;
  ontSn: string;
  billingStatus: BillingStatus;
  billingDueDay: number;
  createdAt: string;
  package: PackageItem;
  networkState: NetworkState;
  alert: DiagnosticAlert | null;
}

export interface CustomerTicketSummary {
  id: string;
  customerId: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: 'ai' | 'admin';
  createdAt: string;
  updatedAt: string;
}

export interface CustomerDetailItem extends CustomerItem {
  tickets: CustomerTicketSummary[];
  actionRequests: Array<{
    id: string;
    customerId: string;
    sessionId: string | null;
    actionType: ActionType;
    reason: string;
    payload: Record<string, unknown>;
    status: ActionStatus;
    decidedAt: string | null;
    createdAt: string;
  }>;
  auditLogs: AuditLogItem[];
}

export interface ExecuteManualActionPayload {
  actionType: ManualActionType;
  reason?: string;
}

export interface ExecuteManualActionResponse {
  executed: boolean;
  actionType: ManualActionType;
  mode: 'SIMULATION' | 'LIVE';
  message: string;
  executionResult: Record<string, unknown>;
  customer: CustomerDetailItem;
}

export interface CreateCustomerPayload {
  fullName: string;
  phone: string;
  address: string;
  packageId: string;
  pppoeUsername: string;
  ontSn: string;
  billingStatus: BillingStatus;
}

export interface ActionRequestItem {
  id: string;
  customerId: string;
  sessionId: string | null;
  actionType: ActionType;
  reason: string;
  payload: Record<string, unknown>;
  status: ActionStatus;
  decidedAt: string | null;
  createdAt: string;
  customer: {
    id: string;
    fullName: string;
    pppoeUsername: string;
    ontSn: string;
    billingStatus?: BillingStatus;
  };
  package?: {
    id: string;
    name: string;
    speedMbps: number;
  };
}

export interface TicketItem {
  id: string;
  customerId: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: 'ai' | 'admin';
  createdAt: string;
  updatedAt: string;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    address: string;
    pppoeUsername: string;
    ontSn: string;
  };
  package: {
    id: string;
    name: string;
    speedMbps: number;
  };
}

export interface CreateTicketPayload {
  customerId: string;
  title: string;
  description: string;
  priority: TicketPriority;
}

export interface UpdateTicketPayload {
  title?: string;
  description?: string;
  priority?: TicketPriority;
  status?: TicketStatus;
}

export interface AuditLogItem {
  id: string;
  customerId: string | null;
  sessionId: string | null;
  eventType: AuditEventType;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
  customerName?: string | null;
  customer?: {
    id: string;
    fullName: string;
    pppoeUsername: string;
  } | null;
}

export interface ChatSessionItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ToolInvocationItem {
  toolCallId: string;
  toolName: string;
  input?: unknown;
  output?: unknown;
}

export interface ChatMessageItem {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolInvocations: ToolInvocationItem[] | null;
  createdAt: string;
}

export interface ChatSessionMessagesResponse {
  session: ChatSessionItem;
  messages: ChatMessageItem[];
  actionRequests: ActionRequestItem[];
}

export interface DashboardSummary {
  kpi: {
    totalCustomers: number;
    onlineNormalCount: number;
    onlinePppoeCount: number;
    alertCount: number;
    criticalAlertCount: number;
    pendingActionsCount: number;
    openTicketsCount: number;
    totalTrafficMbps: number;
    totalCapacityMbps: number;
    avgUtilizationPct: number;
  };
  distributions: {
    scenario: Array<{ name: string; count: number }>;
    optical: Array<{ name: string; count: number }>;
    pppoe: Array<{ name: string; count: number }>;
    billing: Array<{ name: string; count: number }>;
  };
  trafficByPackage: Array<{
    packageName: string;
    customerCount: number;
    totalTrafficMbps: number;
    totalCapacityMbps: number;
  }>;
  recentAlerts: DiagnosticAlert[];
  recentAuditLogs: AuditLogItem[];
}

export const SCENARIO_LABEL_KEYS: Record<ScenarioTag, TranslationKey> = {
  normal: 'scenario.normal',
  isolated: 'scenario.isolated',
  pppoe_stuck: 'scenario.pppoe_stuck',
  ont_hang: 'scenario.ont_hang',
  high_attenuation: 'scenario.high_attenuation',
  los: 'scenario.los',
  dying_gasp: 'scenario.dying_gasp',
  bandwidth_full: 'scenario.bandwidth_full',
  offline: 'scenario.offline',
};

export const SCENARIO_OPTIONS: Array<{
  value: ScenarioTag;
  label: string;
  tone: 'emerald' | 'amber' | 'rose';
}> = [
  { value: 'normal', label: 'Normal', tone: 'emerald' },
  { value: 'isolated', label: 'Isolated (Billing)', tone: 'amber' },
  { value: 'pppoe_stuck', label: 'PPPoE Stuck', tone: 'rose' },
  { value: 'ont_hang', label: 'ONT Hang (RAM ≥90%)', tone: 'amber' },
  { value: 'high_attenuation', label: 'Redaman Tinggi', tone: 'rose' },
  { value: 'los', label: 'LOS (Fiber Cut)', tone: 'rose' },
  { value: 'dying_gasp', label: 'Dying Gasp (Listrik)', tone: 'amber' },
  { value: 'bandwidth_full', label: 'Bandwidth Penuh', tone: 'amber' },
  { value: 'offline', label: 'PPPoE Offline', tone: 'amber' },
];

export interface MikrotikStatusInfo {
  connected: boolean;
  host: string;
  latencyMs: number;
  version?: string;
  boardName?: string;
  uptime?: string;
  secretsCount?: number;
  activeCount?: number;
  error?: string;
}

export interface GenieacsStatusInfo {
  connected: boolean;
  nbiUrl: string;
  latencyMs: number;
  devicesCount?: number;
  error?: string;
}

export interface LiveSyncSummary {
  syncedAt: string;
  importedCount: number;
  updatedCount: number;
  totalCustomers: number;
  activePppoeCount: number;
  genieacsOntCount: number;
  warnings: string[];
}

export interface SystemStatusResponse {
  networkMode: 'SIMULATION' | 'LIVE';
  lastSyncedAt: string | null;
  lastSyncSummary: LiveSyncSummary | null;
  lastSyncError: string | null;
  mikrotik: MikrotikStatusInfo;
  genieacs: GenieacsStatusInfo;
}

export interface TestConnectionResponse {
  testedAt: string;
  allConnected: boolean;
  mikrotik: MikrotikStatusInfo;
  genieacs: GenieacsStatusInfo;
}

export interface SetSystemModeResponse {
  previousMode: 'SIMULATION' | 'LIVE';
  networkMode: 'SIMULATION' | 'LIVE';
  syncSummary: LiveSyncSummary | null;
  syncError: string | null;
}

export const ACTION_LABEL_KEYS: Record<ActionType, TranslationKey> = {
  kick_pppoe: 'action.kick_pppoe',
  reboot_ont: 'action.reboot_ont',
  open_isolation: 'action.open_isolation',
  boost_bandwidth: 'action.boost_bandwidth',
  create_ticket: 'action.create_ticket',
  isolate_customer: 'action.isolate_customer',
  extend_due_date: 'action.extend_due_date',
  create_single_invoice: 'action.create_single_invoice',
  pay_invoice: 'action.pay_invoice',
};

export const ACTION_LABELS: Record<ActionType, string> = {
  kick_pppoe: 'Reset PPPoE',
  reboot_ont: 'Reboot ONT',
  open_isolation: 'Buka Isolir',
  boost_bandwidth: 'Boost Bandwidth',
  create_ticket: 'Buat Tiket',
  isolate_customer: 'Isolir Pelanggan',
  extend_due_date: 'Perpanjang Tempo',
  create_single_invoice: 'Buat Tagihan',
  pay_invoice: 'Catat Bayar',
};
