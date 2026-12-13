export const BILLING_STATUSES = ['paid', 'unpaid', 'isolated'] as const;
export type BillingStatus = (typeof BILLING_STATUSES)[number];

export const PPPOE_STATUSES = ['online', 'offline', 'stuck'] as const;
export type PppoeStatus = (typeof PPPOE_STATUSES)[number];

export const OPTICAL_STATUSES = ['online', 'los', 'dying_gasp'] as const;
export type OpticalStatus = (typeof OPTICAL_STATUSES)[number];

export const SCENARIO_TAGS = [
  'normal',
  'isolated',
  'pppoe_stuck',
  'ont_hang',
  'high_attenuation',
  'los',
  'dying_gasp',
  'bandwidth_full',
  'offline',
] as const;
export type ScenarioTag = (typeof SCENARIO_TAGS)[number];

export const MANUAL_ACTION_TYPES = [
  'kick_pppoe',
  'reboot_ont',
  'open_isolation',
  'boost_bandwidth',
] as const;
export type ManualActionType = (typeof MANUAL_ACTION_TYPES)[number];

export const ACTION_TYPES = [
  ...MANUAL_ACTION_TYPES,
  'create_ticket',
  'isolate_customer',
  'extend_due_date',
  'create_single_invoice',
  'pay_invoice',
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const ACTION_STATUSES = ['pending', 'approved', 'rejected', 'executed', 'failed'] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const TICKET_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const AUDIT_EVENT_TYPES = [
  'tool_call',
  'diagnosis',
  'action_approved',
  'action_rejected',
  'action_executed',
] as const;
export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

export const CHAT_ROLES = ['user', 'assistant', 'tool'] as const;
export type ChatRole = (typeof CHAT_ROLES)[number];

export const USER_ROLES = ['admin', 'operator'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const INVOICE_STATUSES = ['unpaid', 'paid', 'overdue', 'void'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ['cash', 'transfer', 'qris', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
