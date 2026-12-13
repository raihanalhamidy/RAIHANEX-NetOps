import { getNetworkAdapter } from '../adapters/network.adapter.js';
import { db } from '../db/index.js';
import {
  tickets,
  type AiActionRequestRow,
  type CustomerRow,
} from '../db/schema.js';
import { TICKET_PRIORITIES, type TicketPriority } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';
import {
  boostBandwidthPayloadSchema,
  createSingleInvoicePayloadSchema,
  createTicketPayloadSchema,
  extendDueDatePayloadSchema,
  formatZodError,
  isolateCustomerPayloadSchema,
  openIsolationPayloadSchema,
  payInvoicePayloadSchema,
} from './action.schemas.js';
import {
  createSingleInvoice,
  extendInvoiceDueDate,
  manualIsolateCustomer,
  manualRestoreCustomer,
  markInvoicePaid,
} from './billing.service.js';

export interface ExecuteApprovedActionParams {
  action: AiActionRequestRow;
  customer: CustomerRow;
  actorLabel: string;
}

function parseActionPayload<T>(
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false; error: import('zod').ZodError } },
  rawPayload: unknown,
  actionType: string
): T {
  const parsed = schema.safeParse(rawPayload ?? {});
  if (!parsed.success) {
    throw new AppError(
      `Payload aksi '${actionType}' tidak valid: ${formatZodError(parsed.error)}`,
      400
    );
  }
  return parsed.data;
}

export async function executeApprovedAction({
  action,
  customer,
  actorLabel,
}: ExecuteApprovedActionParams): Promise<Record<string, unknown>> {
  const rawPayload = (action.payload ?? {}) as Record<string, unknown>;

  if (action.actionType === 'create_ticket') {
    const payload = parseActionPayload(createTicketPayloadSchema, rawPayload, action.actionType);
    const rawPriority = typeof payload.priority === 'string' ? payload.priority : 'high';
    const validPriority: TicketPriority = (TICKET_PRIORITIES as readonly string[]).includes(
      rawPriority
    )
      ? (rawPriority as TicketPriority)
      : 'high';

    const title =
      typeof payload.title === 'string' && payload.title.trim().length > 0
        ? payload.title.trim()
        : `Gangguan Jaringan — ${customer.fullName}`;

    const description =
      typeof payload.description === 'string' && payload.description.trim().length > 0
        ? payload.description.trim()
        : action.reason;

    const [createdTicket] = await db
      .insert(tickets)
      .values({
        customerId: customer.id,
        title,
        description,
        priority: validPriority,
        status: 'open',
        createdBy: 'ai',
      })
      .returning();

    return {
      type: 'ticket_created',
      ticketId: createdTicket.id,
      title: createdTicket.title,
      priority: createdTicket.priority,
    };
  }

  if (action.actionType === 'open_isolation') {
    const payload = parseActionPayload(openIsolationPayloadSchema, rawPayload, action.actionType);
    const res = await manualRestoreCustomer(customer.id, {
      reason: payload.note?.trim() || action.reason,
      actor: actorLabel,
    });
    return { type: 'billing_manual_restore', ...res };
  }

  if (action.actionType === 'isolate_customer') {
    const payload = parseActionPayload(isolateCustomerPayloadSchema, rawPayload, action.actionType);
    const res = await manualIsolateCustomer(customer.id, {
      reason: payload.note?.trim() || action.reason,
      actor: actorLabel,
    });
    return { type: 'billing_manual_isolate', ...res };
  }

  if (action.actionType === 'extend_due_date') {
    const payload = parseActionPayload(extendDueDatePayloadSchema, rawPayload, action.actionType);
    const res = await extendInvoiceDueDate(payload.invoice_id, {
      extendDays: payload.extra_days,
      note: payload.note?.trim() || action.reason,
      actor: actorLabel,
    });
    return {
      type: 'invoice_due_extended',
      invoiceId: res.invoice.id,
      invoiceNumber: res.invoice.invoiceNumber,
      previousDueDate: res.previousDueDate,
      newDueDate: res.newDueDate,
      addedDays: res.addedDays,
      autoRestored: res.autoRestored,
      customerBillingStatus: res.customerBillingStatus,
    };
  }

  if (action.actionType === 'create_single_invoice') {
    const payload = parseActionPayload(
      createSingleInvoicePayloadSchema,
      rawPayload,
      action.actionType
    );
    const res = await createSingleInvoice({
      customerId: customer.id,
      billingPeriod: payload.billing_period,
      amount: payload.amount,
      dueDate: payload.due_date,
      note: payload.note?.trim() || action.reason,
      actor: actorLabel,
    });
    return {
      type: 'single_invoice_created',
      invoiceId: res.invoice.id,
      invoiceNumber: res.invoice.invoiceNumber,
      billingPeriod: res.invoice.billingPeriod,
      amount: res.invoice.amount,
      dueDate: res.invoice.dueDate,
      customerBillingStatus: res.customerBillingStatus,
    };
  }

  if (action.actionType === 'pay_invoice') {
    const payload = parseActionPayload(payInvoicePayloadSchema, rawPayload, action.actionType);
    const res = await markInvoicePaid(payload.invoice_id, {
      amount: payload.amount,
      method: payload.method,
      reference: payload.reference?.trim() || undefined,
      note: payload.note?.trim() || action.reason,
      actor: actorLabel,
    });
    return {
      type: 'invoice_paid',
      invoiceId: res.invoice.id,
      invoiceNumber: res.invoice.invoiceNumber,
      paymentId: res.payment.id,
      amount: res.payment.amount,
      method: res.payment.method,
      autoRestored: res.autoRestored,
      customerBillingStatus: res.customerBillingStatus,
    };
  }

  const adapter = getNetworkAdapter();

  if (action.actionType === 'kick_pppoe') {
    const res = await adapter.kickPppoe(customer.id);
    return { ...res };
  }

  if (action.actionType === 'reboot_ont') {
    const res = await adapter.rebootOnt(customer.id);
    return { ...res };
  }

  if (action.actionType === 'boost_bandwidth') {
    const payload = parseActionPayload(boostBandwidthPayloadSchema, rawPayload, action.actionType);
    const res = await adapter.boostBandwidth(
      customer.id,
      payload.boost_mbps,
      payload.duration_minutes
    );
    return { ...res };
  }

  throw new AppError(`Jenis aksi '${String(action.actionType)}' tidak dikenal.`, 400);
}
