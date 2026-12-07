import { and, eq, inArray, lt } from 'drizzle-orm';
import { getNetworkAdapter, type NetworkActionResult } from '../../adapters/network.adapter.js';
import { db } from '../../db/index.js';
import { customers, invoices, type InvoiceRow } from '../../db/schema.js';
import type { BillingStatus } from '../../types/domain.js';
import { recordAuditLog } from '../audit.service.js';
import { getNetworkMode } from '../network-mode.service.js';
import {
  BILLING_ERROR_CODES,
  createBillingError,
  findCustomerWithPackage,
  getTodayWibDateString,
  normalizeActor,
  resolveOriginalMikrotikProfile,
} from './billing.helpers.js';

export interface ManualBillingCustomerActionInput {
  reason?: string;
  actor: string;
}

export interface RunOverdueAutoIsolateOptions {
  actor?: string;
  now?: Date;
}

export interface RunOverdueAutoIsolateResult {
  checkedAt: string;
  referenceDate: string;
  markedOverdueCount: number;
  isolatedCount: number;
  alreadyIsolatedCount: number;
  failedCount: number;
  isolatedCustomerIds: string[];
  errors: Array<{ customerId: string; fullName: string; error: string }>;
}

async function recordFailureAuditSafely(
  customerId: string,
  summary: string,
  details: Record<string, unknown>
): Promise<void> {
  try {
    await recordAuditLog({ customerId, sessionId: null, eventType: 'action_executed', summary, details });
  } catch {
    // Jangan tutupi error eksekusi asli atau hentikan batch berikutnya
  }
}

export async function manualIsolateCustomer(
  customerId: string,
  input: ManualBillingCustomerActionInput
) {
  const actor = normalizeActor(input.actor);
  const reason = input.reason?.trim() || null;

  const customerCtx = await findCustomerWithPackage(customerId);
  if (!customerCtx) {
    throw createBillingError(BILLING_ERROR_CODES.CUSTOMER_NOT_FOUND, 'Pelanggan tidak ditemukan.', 404);
  }

  const { customer } = customerCtx;
  const mode = getNetworkMode();

  let result: NetworkActionResult;
  try {
    result = await getNetworkAdapter().isolateCustomer(customer.id);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Gagal mengeksekusi isolir manual.';
    await recordFailureAuditSafely(
      customer.id,
      `${actor} gagal melakukan isolir manual untuk ${customer.fullName}: ${errorMessage}`,
      { source: 'billing_manual', action: 'manual_isolate', event: 'failed', actor, reason, mode, error: errorMessage }
    );
    throw error;
  }

  await recordAuditLog({
    customerId: customer.id,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} melakukan isolir manual untuk ${customer.fullName}${reason ? ` (${reason})` : ''}.`,
    details: {
      source: 'billing_manual',
      action: 'manual_isolate',
      event: 'executed',
      actor,
      reason,
      mode: result.mode,
      previousBillingStatus: customer.billingStatus,
      newBillingStatus: 'isolated',
      executionResult: { ...result },
    },
  });

  return {
    customerId: customer.id,
    fullName: customer.fullName,
    billingStatus: 'isolated' as BillingStatus,
    mode: result.mode,
    message: result.message,
    executionResult: result,
  };
}

export async function manualRestoreCustomer(
  customerId: string,
  input: ManualBillingCustomerActionInput
) {
  const actor = normalizeActor(input.actor);
  const reason = input.reason?.trim() || null;

  const [customerCtx, openInvoices] = await Promise.all([
    findCustomerWithPackage(customerId),
    db
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.customerId, customerId), inArray(invoices.status, ['unpaid', 'overdue']))),
  ]);

  if (!customerCtx) {
    throw createBillingError(BILLING_ERROR_CODES.CUSTOMER_NOT_FOUND, 'Pelanggan tidak ditemukan.', 404);
  }

  const { customer, pkg } = customerCtx;
  const targetBillingStatus: 'paid' | 'unpaid' = openInvoices.length > 0 ? 'unpaid' : 'paid';
  const targetProfile = await resolveOriginalMikrotikProfile(pkg.name, pkg.speedMbps);
  const mode = getNetworkMode();

  let result: NetworkActionResult;
  try {
    result = await getNetworkAdapter().openIsolation(customer.id, { targetBillingStatus, targetProfile });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Gagal membuka isolir secara manual.';
    await recordFailureAuditSafely(
      customer.id,
      `${actor} gagal membuka isolir manual untuk ${customer.fullName}: ${errorMessage}`,
      {
        source: 'billing_manual',
        action: 'manual_restore',
        event: 'failed',
        actor,
        reason,
        targetBillingStatus,
        targetProfile,
        mode,
        error: errorMessage,
      }
    );
    throw error;
  }

  await recordAuditLog({
    customerId: customer.id,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} membuka isolir manual untuk ${customer.fullName} (status billing: ${targetBillingStatus})${reason ? ` — ${reason}` : ''}.`,
    details: {
      source: 'billing_manual',
      action: 'manual_restore',
      event: 'executed',
      actor,
      reason,
      mode: result.mode,
      previousBillingStatus: customer.billingStatus,
      newBillingStatus: targetBillingStatus,
      restoredProfile: targetProfile,
      openInvoicesCount: openInvoices.length,
      executionResult: { ...result },
    },
  });

  return {
    customerId: customer.id,
    fullName: customer.fullName,
    billingStatus: targetBillingStatus as BillingStatus,
    restoredProfile: targetProfile,
    mode: result.mode,
    message: result.message,
    executionResult: result,
  };
}

export async function runOverdueAutoIsolate(
  options: RunOverdueAutoIsolateOptions = {}
): Promise<RunOverdueAutoIsolateResult> {
  const now = options.now ?? new Date();
  const referenceDate = getTodayWibDateString(now);
  const actor = normalizeActor(options.actor, 'billing-scheduler');

  const overdueRows = await db
    .select({ invoice: invoices, customer: customers })
    .from(invoices)
    .innerJoin(customers, eq(invoices.customerId, customers.id))
    .where(and(inArray(invoices.status, ['unpaid', 'overdue']), lt(invoices.dueDate, referenceDate)));

  const unpaidIdsToMarkOverdue = overdueRows
    .filter((row) => row.invoice.status === 'unpaid')
    .map((row) => row.invoice.id);

  let markedOverdueCount = 0;
  if (unpaidIdsToMarkOverdue.length > 0) {
    const markedRows = await db
      .update(invoices)
      .set({ status: 'overdue', updatedAt: now })
      .where(inArray(invoices.id, unpaidIdsToMarkOverdue))
      .returning({ id: invoices.id });
    markedOverdueCount = markedRows.length;
  }

  const byCustomer = new Map<
    string,
    { customer: (typeof overdueRows)[number]['customer']; invoices: InvoiceRow[] }
  >();
  for (const row of overdueRows) {
    const existing = byCustomer.get(row.customer.id);
    if (existing) existing.invoices.push(row.invoice);
    else byCustomer.set(row.customer.id, { customer: row.customer, invoices: [row.invoice] });
  }

  const adapter = getNetworkAdapter();
  const mode = getNetworkMode();
  let isolatedCount = 0;
  let alreadyIsolatedCount = 0;
  let failedCount = 0;
  const isolatedCustomerIds: string[] = [];
  const errors: Array<{ customerId: string; fullName: string; error: string }> = [];

  for (const { customer, invoices: customerOverdueInvoices } of byCustomer.values()) {
    if (customer.billingStatus === 'isolated') {
      alreadyIsolatedCount += 1;
      continue;
    }

    const invoiceIds = customerOverdueInvoices.map((inv) => inv.id);
    const invoiceNumbers = customerOverdueInvoices.map((inv) => inv.invoiceNumber);

    try {
      const result = await adapter.isolateCustomer(customer.id);
      isolatedCount += 1;
      isolatedCustomerIds.push(customer.id);

      await recordAuditLog({
        customerId: customer.id,
        sessionId: null,
        eventType: 'action_executed',
        summary: `Auto-isolir dijalankan oleh ${actor} untuk ${customer.fullName} karena melewati jatuh tempo (${invoiceNumbers.join(', ')}).`,
        details: {
          source: 'billing_auto_isolate',
          action: 'auto_isolate',
          event: 'executed',
          actor,
          mode: result.mode,
          referenceDate,
          overdueInvoiceIds: invoiceIds,
          overdueInvoiceNumbers: invoiceNumbers,
          executionResult: { ...result },
        },
      });
    } catch (error) {
      failedCount += 1;
      const errorMessage = error instanceof Error ? error.message : 'Gagal menjalankan auto-isolir.';
      errors.push({ customerId: customer.id, fullName: customer.fullName, error: errorMessage });

      await recordFailureAuditSafely(
        customer.id,
        `Auto-isolir gagal untuk ${customer.fullName} (${invoiceNumbers.join(', ')}): ${errorMessage}`,
        {
          source: 'billing_auto_isolate',
          action: 'auto_isolate',
          event: 'failed',
          actor,
          mode,
          referenceDate,
          overdueInvoiceIds: invoiceIds,
          overdueInvoiceNumbers: invoiceNumbers,
          error: errorMessage,
        }
      );
    }
  }

  return {
    checkedAt: now.toISOString(),
    referenceDate,
    markedOverdueCount,
    isolatedCount,
    alreadyIsolatedCount,
    failedCount,
    isolatedCustomerIds,
    errors,
  };
}
