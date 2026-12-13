import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  date,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { ActionType } from '../types/domain.js';

// 1. Tabel packages
export const packages = pgTable('packages', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  speedMbps: integer('speed_mbps').notNull(),
  price: integer('price').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. Tabel customers
export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    address: text('address').notNull(),
    packageId: uuid('package_id')
      .notNull()
      .references(() => packages.id, { onDelete: 'restrict' }),
    pppoeUsername: text('pppoe_username').notNull().unique(),
    ontSn: text('ont_sn').notNull().unique(),
    billingStatus: text('billing_status').notNull().default('paid'),
    billingDueDay: integer('billing_due_day').notNull().default(10),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customers_package_id').on(table.packageId),
    index('idx_customers_billing_status').on(table.billingStatus),
  ]
);

// 3. Tabel network_states
export const networkStates = pgTable(
  'network_states',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .unique()
      .references(() => customers.id, { onDelete: 'cascade' }),
    pppoeStatus: text('pppoe_status').notNull().default('online'),
    opticalStatus: text('optical_status').notNull().default('online'),
    rxPowerDbm: numeric('rx_power_dbm', { precision: 5, scale: 2 }),
    ontRamUsagePct: integer('ont_ram_usage_pct').notNull().default(35),
    currentTrafficMbps: numeric('current_traffic_mbps', { precision: 6, scale: 2 })
      .notNull()
      .default('0'),
    uptimeSeconds: integer('uptime_seconds').notNull().default(0),
    scenarioTag: text('scenario_tag').notNull().default('normal'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_network_states_scenario_tag').on(table.scenarioTag),
    index('idx_network_states_optical_status').on(table.opticalStatus),
    index('idx_network_states_pppoe_status').on(table.pppoeStatus),
  ]
);

// 4. Tabel chat_sessions
export const chatSessions = pgTable(
  'chat_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_chat_sessions_updated_at').on(table.updatedAt)]
);

// 5. Tabel chat_messages
export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => chatSessions.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    content: text('content').notNull().default(''),
    toolInvocations: jsonb('tool_invocations').$type<unknown[] | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_chat_messages_session_created').on(table.sessionId, table.createdAt)]
);

// 6. Tabel ai_action_requests
export const aiActionRequests = pgTable(
  'ai_action_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => chatSessions.id, { onDelete: 'set null' }),
    actionType: text('action_type').$type<ActionType>().notNull(),
    reason: text('reason').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    status: text('status').notNull().default('pending'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_ai_action_requests_status_created').on(table.status, table.createdAt),
    index('idx_ai_action_requests_customer_id').on(table.customerId),
  ]
);

// 7. Tabel tickets
export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    priority: text('priority').notNull().default('medium'),
    status: text('status').notNull().default('open'),
    createdBy: text('created_by').notNull().default('admin'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_tickets_status_priority').on(table.status, table.priority),
    index('idx_tickets_status_created').on(table.status, table.createdAt),
    index('idx_tickets_customer_id').on(table.customerId),
  ]
);

// 8. Tabel ai_audit_logs
export const aiAuditLogs = pgTable(
  'ai_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id').references(() => chatSessions.id, { onDelete: 'set null' }),
    eventType: text('event_type').notNull(),
    summary: text('summary').notNull(),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_ai_audit_logs_created_at').on(table.createdAt),
    index('idx_ai_audit_logs_customer_id').on(table.customerId),
    index('idx_ai_audit_logs_event_type').on(table.eventType),
  ]
);

// 9. Tabel users (Auth & RBAC)
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull().unique(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('operator'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_users_role').on(table.role)]
);

// 10. Tabel billing_packages
export const billingPackages = pgTable('billing_packages', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  mikrotikProfile: text('mikrotik_profile').notNull().unique(),
  speedMbps: integer('speed_mbps').notNull(),
  monthlyPrice: integer('monthly_price').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 11. Tabel invoices
export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    invoiceNumber: text('invoice_number').notNull().unique(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    packageName: text('package_name').notNull(),
    billingPeriod: text('billing_period').notNull(),
    amount: integer('amount').notNull(),
    originalDueDate: date('original_due_date', { mode: 'string' }).notNull(),
    dueDate: date('due_date', { mode: 'string' }).notNull(),
    extensionDays: integer('extension_days').notNull().default(0),
    extensionNote: text('extension_note'),
    status: text('status').notNull().default('unpaid'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_invoices_status_due_date').on(table.status, table.dueDate),
    uniqueIndex('idx_invoices_customer_period')
      .on(table.customerId, table.billingPeriod)
      .where(sql`${table.status} <> 'void'`),
  ]
);

// 12. Tabel payments
export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    method: text('method').notNull(),
    reference: text('reference'),
    note: text('note'),
    recordedBy: text('recorded_by').notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_payments_invoice_id').on(table.invoiceId)]
);

// 13. Tabel billing_settings (Pengaturan Global Billing & Scheduler)
export const billingSettings = pgTable('billing_settings', {
  id: text('id').primaryKey().default('default'),
  autoGenerateEnabled: boolean('auto_generate_enabled').notNull().default(false),
  autoGenerateDay: integer('auto_generate_day').notNull().default(1),
  lastAutoGeneratedPeriod: text('last_auto_generated_period'),
  autoIsolateEnabled: boolean('auto_isolate_enabled').notNull().default(true),
  autoIsolateIntervalMinutes: integer('auto_isolate_interval_minutes').notNull().default(15),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export type PackageRow = typeof packages.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type NetworkStateRow = typeof networkStates.$inferSelect;
export type ChatSessionRow = typeof chatSessions.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type AiActionRequestRow = typeof aiActionRequests.$inferSelect;
export type TicketRow = typeof tickets.$inferSelect;
export type AiAuditLogRow = typeof aiAuditLogs.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type BillingPackageRow = typeof billingPackages.$inferSelect;
export type InvoiceRow = typeof invoices.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type BillingSettingsRow = typeof billingSettings.$inferSelect;
