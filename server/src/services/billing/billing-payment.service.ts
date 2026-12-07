import { and, eq, inArray } from 'drizzle-orm';
import type { NetworkActionResult } from '../../adapters/network.adapter.js';
import { db } from '../../db/index.js';
import { customers, invoices, payments } from '../../db/schema.js';
import type { BillingStatus, InvoiceStatus, PaymentMethod } from '../../types/domain.js';
import { recordAuditLog } from '../audit.service.js';
import {
  BILLING_ERROR_CODES,
  createBillingError,
  findCustomerWithPackage,
  getTodayWibDateString,
  normalizeActor,
  resolveDueDateExtensionTarget,
  restoreIsolatedCustomer,
  throwInvoiceTransitionError,
} from './billing.helpers.js';

export interface MarkInvoicePaidInput {
  amount?: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
  actor: string;
}

export interface ExtendInvoiceDueDateInput {
  extendDays?: number;
  newDueDate?: string;
  note?: string;
  actor: string;
  now?: Date;
}

export async function markInvoicePaid(invoiceId: string, input: MarkInvoicePaidInput) {
  const actor = normalizeActor(input.actor);
  const now = new Date();

  const updatedRows = await db
    .update(invoices)
    .set({ status: 'paid', paidAt: now, updatedAt: now })
    .where(and(eq(invoices.id, invoiceId), inArray(invoices.status, ['unpaid', 'overdue'])))
    .returning();

  if (updatedRows.length === 0) {
    await throwInvoiceTransitionError(
      invoiceId,
      (status) => `Invoice sudah berstatus '${status}' dan tidak dapat dibayar ulang.`
    );
  }

  const paidInvoice = updatedRows[0];
  const paidAmount = input.amount ?? paidInvoice.amount;

  const [payment] = await db
    .insert(payments)
    .values({
      invoiceId: paidInvoice.id,
      customerId: paidInvoice.customerId,
      amount: paidAmount,
      method: input.method,
      reference: input.reference?.trim() || null,
      note: input.note?.trim() || null,
      recordedBy: actor,
      paidAt: now,
    })
    .returning();

  const [customerCtx, remainingOpenInvoices] = await Promise.all([
    findCustomerWithPackage(paidInvoice.customerId),
    db
      .select({ id: invoices.id, status: invoices.status })
      .from(invoices)
      .where(
        and(
          eq(invoices.customerId, paidInvoice.customerId),
          inArray(invoices.status, ['unpaid', 'overdue'])
        )
      ),
  ]);

  let autoRestored = false;
  let restorationResult: NetworkActionResult | null = null;
  let customerBillingStatus: BillingStatus =
    (customerCtx?.customer.billingStatus as BillingStatus | undefined) ?? 'paid';

  if (customerCtx && remainingOpenInvoices.length === 0) {
    if (customerCtx.customer.billingStatus === 'isolated') {
      restorationResult = await restoreIsolatedCustomer(customerCtx, 'paid');
      autoRestored = true;
      customerBillingStatus = 'paid';
    } else if (customerCtx.customer.billingStatus !== 'paid') {
      await db
        .update(customers)
        .set({ billingStatus: 'paid' })
        .where(eq(customers.id, customerCtx.customer.id));
      customerBillingStatus = 'paid';
    }
  }

  await recordAuditLog({
    customerId: paidInvoice.customerId,
    sessionId: null,
    eventType: 'action_executed',
    summary: autoRestored
      ? `${actor} mencatat pembayaran ${paidInvoice.invoiceNumber} (Rp${paidAmount.toLocaleString('id-ID')}) dan membuka isolir otomatis untuk ${customerCtx?.customer.fullName ?? paidInvoice.customerId}.`
      : `${actor} mencatat pembayaran ${paidInvoice.invoiceNumber} (Rp${paidAmount.toLocaleString('id-ID')}) via ${input.method}.`,
    details: {
      source: 'billing',
      action: autoRestored ? 'invoice_paid_and_auto_restored' : 'invoice_paid',
      actor,
      invoiceId: paidInvoice.id,
      invoiceNumber: paidInvoice.invoiceNumber,
      paymentId: payment.id,
      amount: paidAmount,
      method: input.method,
      reference: payment.reference,
      remainingOpenInvoicesCount: remainingOpenInvoices.length,
      autoRestored,
      restorationResult: restorationResult ? { ...restorationResult } : null,
    },
  });

  return { invoice: paidInvoice, payment, autoRestored, restorationResult, customerBillingStatus };
}

export async function voidInvoice(invoiceId: string, input: { reason?: string; actor: string }) {
  const actor = normalizeActor(input.actor);
  const now = new Date();

  const updatedRows = await db
    .update(invoices)
    .set({
      status: 'void',
      extensionNote: input.reason?.trim() || undefined,
      updatedAt: now,
    })
    .where(and(eq(invoices.id, invoiceId), inArray(invoices.status, ['unpaid', 'overdue'])))
    .returning();

  if (updatedRows.length === 0) {
    await throwInvoiceTransitionError(
      invoiceId,
      (status) => `Invoice berstatus '${status}' tidak dapat dibatalkan (void).`
    );
  }

  const voidedInvoice = updatedRows[0];

  await recordAuditLog({
    customerId: voidedInvoice.customerId,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} membatalkan (void) invoice ${voidedInvoice.invoiceNumber}.`,
    details: {
      source: 'billing',
      action: 'invoice_voided',
      actor,
      invoiceId: voidedInvoice.id,
      invoiceNumber: voidedInvoice.invoiceNumber,
      reason: input.reason?.trim() || null,
    },
  });

  return voidedInvoice;
}

export async function extendInvoiceDueDate(
  invoiceId: string,
  input: ExtendInvoiceDueDateInput
) {
  const actor = normalizeActor(input.actor);
  const now = input.now ?? new Date();

  const invoiceRows = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  if (invoiceRows.length === 0) {
    throw createBillingError(BILLING_ERROR_CODES.INVOICE_NOT_FOUND, 'Invoice tidak ditemukan.', 404);
  }

  const currentInvoice = invoiceRows[0];
  if (currentInvoice.status !== 'unpaid' && currentInvoice.status !== 'overdue') {
    throw createBillingError(
      BILLING_ERROR_CODES.INVOICE_STATUS_CONFLICT,
      `Invoice berstatus '${currentInvoice.status}' tidak dapat diperpanjang jatuh temponya.`,
      409
    );
  }

  const { targetDueDate, addedDays } = resolveDueDateExtensionTarget(currentInvoice.dueDate, input);
  const today = getTodayWibDateString(now);
  const nextStatus: InvoiceStatus =
    currentInvoice.status === 'overdue' && targetDueDate >= today
      ? 'unpaid'
      : (currentInvoice.status as InvoiceStatus);

  const [updatedInvoice] = await db
    .update(invoices)
    .set({
      dueDate: targetDueDate,
      extensionDays: currentInvoice.extensionDays + addedDays,
      extensionNote: input.note?.trim() || currentInvoice.extensionNote,
      status: nextStatus,
      updatedAt: now,
    })
    .where(eq(invoices.id, currentInvoice.id))
    .returning();

  const [customerCtx, remainingOverdueInvoices] = await Promise.all([
    findCustomerWithPackage(currentInvoice.customerId),
    db
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.customerId, currentInvoice.customerId), eq(invoices.status, 'overdue'))),
  ]);

  let autoRestored = false;
  let restorationResult: NetworkActionResult | null = null;
  let customerBillingStatus: BillingStatus =
    (customerCtx?.customer.billingStatus as BillingStatus | undefined) ?? 'unpaid';

  if (
    customerCtx &&
    customerCtx.customer.billingStatus === 'isolated' &&
    remainingOverdueInvoices.length === 0
  ) {
    restorationResult = await restoreIsolatedCustomer(customerCtx, 'unpaid');
    autoRestored = true;
    customerBillingStatus = 'unpaid';
  }

  await recordAuditLog({
    customerId: currentInvoice.customerId,
    sessionId: null,
    eventType: 'action_executed',
    summary: autoRestored
      ? `${actor} memperpanjang jatuh tempo ${currentInvoice.invoiceNumber} menjadi ${targetDueDate} (+${addedDays} hari) dan membuka isolir sementara untuk ${customerCtx?.customer.fullName ?? currentInvoice.customerId}.`
      : `${actor} memperpanjang jatuh tempo ${currentInvoice.invoiceNumber} dari ${currentInvoice.dueDate} menjadi ${targetDueDate} (+${addedDays} hari).`,
    details: {
      source: 'billing',
      action: autoRestored ? 'invoice_due_extended_and_restored' : 'invoice_due_extended',
      actor,
      invoiceId: currentInvoice.id,
      invoiceNumber: currentInvoice.invoiceNumber,
      previousDueDate: currentInvoice.dueDate,
      newDueDate: targetDueDate,
      addedDays,
      totalExtensionDays: updatedInvoice.extensionDays,
      note: input.note?.trim() || null,
      previousStatus: currentInvoice.status,
      newStatus: updatedInvoice.status,
      remainingOverdueCount: remainingOverdueInvoices.length,
      autoRestored,
      restorationResult: restorationResult ? { ...restorationResult } : null,
    },
  });

  return {
    invoice: updatedInvoice,
    previousDueDate: currentInvoice.dueDate,
    newDueDate: targetDueDate,
    addedDays,
    autoRestored,
    restorationResult,
    customerBillingStatus,
  };
}
