import { eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  type InvoiceRow,
} from '../../db/schema.js';
import type { BillingStatus, InvoiceStatus } from '../../types/domain.js';
import { recordAuditLog } from '../audit.service.js';
import {
  BILLING_ERROR_CODES,
  DEFAULT_FALLBACK_MONTHLY_PRICE,
  assertValidBillingPeriod,
  computeDueDateForPeriod,
  createBillingError,
  findCustomerWithPackage,
  findMaxInvoiceSequence,
  formatInvoiceNumber,
  getCurrentBillingPeriodWib,
  getInvoiceNumberPrefix,
  isUniqueViolationError,
  isValidDateString,
  matchBillingPackage,
  normalizeActor,
  resolveSafeDueDay,
} from './billing.helpers.js';

export interface CreateSingleInvoiceInput {
  customerId: string;
  billingPeriod?: string;
  amount?: number;
  dueDate?: string;
  note?: string;
  actor?: string;
}

export interface CreateSingleInvoiceResult {
  invoice: InvoiceRow;
  customerBillingStatus: BillingStatus;
  isAmountOverridden: boolean;
  isDueDateOverridden: boolean;
  note: string | null;
}

/**
 * Membuat tagihan satuan (1 pelanggan) pada periode tertentu,
 * mendukung override nominal/jatuh tempo serta penerbitan ulang setelah invoice void.
 */
export async function createSingleInvoice(
  input: CreateSingleInvoiceInput
): Promise<CreateSingleInvoiceResult> {
  const actor = normalizeActor(input.actor);
  const targetPeriod = input.billingPeriod?.trim() || getCurrentBillingPeriodWib();
  assertValidBillingPeriod(
    targetPeriod,
    "Format periode billing tidak valid. Gunakan 'YYYY-MM' (contoh: 2026-12)."
  );

  if (input.amount !== undefined && (!Number.isInteger(input.amount) || input.amount < 0)) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_EXTEND_INPUT,
      'Nominal tagihan harus berupa bilangan bulat >= 0.',
      400
    );
  }

  const trimmedDueDate = input.dueDate?.trim();
  if (trimmedDueDate !== undefined && trimmedDueDate.length > 0 && !isValidDateString(trimmedDueDate)) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_DATE_FORMAT,
      "Format dueDate tidak valid. Gunakan 'YYYY-MM-DD'.",
      400
    );
  }

  const customerCtx = await findCustomerWithPackage(input.customerId);
  if (!customerCtx) {
    throw createBillingError(
      BILLING_ERROR_CODES.CUSTOMER_NOT_FOUND,
      'Pelanggan tidak ditemukan.',
      404
    );
  }

  const [allBillingPackages, existingPeriodInvoices] = await Promise.all([
    db.select().from(billingPackages),
    db
      .select({
        customerId: invoices.customerId,
        invoiceNumber: invoices.invoiceNumber,
        status: invoices.status,
      })
      .from(invoices)
      .where(eq(invoices.billingPeriod, targetPeriod)),
  ]);

  const hasActiveInvoice = existingPeriodInvoices.some(
    (row) => row.customerId === customerCtx.customer.id && row.status !== 'void'
  );
  if (hasActiveInvoice) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVOICE_STATUS_CONFLICT,
      `Pelanggan sudah memiliki tagihan aktif pada periode ${targetPeriod}.`,
      409
    );
  }

  const matchedPkg = matchBillingPackage(
    allBillingPackages,
    customerCtx.pkg.name,
    customerCtx.pkg.speedMbps
  );
  const defaultAmount = matchedPkg
    ? matchedPkg.monthlyPrice
    : customerCtx.pkg.price > 0
      ? customerCtx.pkg.price
      : DEFAULT_FALLBACK_MONTHLY_PRICE;
  const resolvedPackageName = matchedPkg ? matchedPkg.name : customerCtx.pkg.name;

  const isAmountOverridden = input.amount !== undefined;
  const amount = isAmountOverridden ? input.amount! : defaultAmount;

  const defaultDueDate = computeDueDateForPeriod(
    targetPeriod,
    resolveSafeDueDay(customerCtx.customer.billingDueDay)
  );
  const isDueDateOverridden = Boolean(trimmedDueDate && trimmedDueDate.length > 0);
  const dueDate = isDueDateOverridden ? trimmedDueDate! : defaultDueDate;

  const prefix = getInvoiceNumberPrefix(targetPeriod);
  const nextSequence =
    findMaxInvoiceSequence(
      existingPeriodInvoices.map((row) => row.invoiceNumber),
      prefix
    ) + 1;
  const invoiceNumber = formatInvoiceNumber(prefix, nextSequence);
  const cleanNote = input.note?.trim() || null;

  let created: InvoiceRow;
  try {
    const inserted = await db
      .insert(invoices)
      .values({
        invoiceNumber,
        customerId: customerCtx.customer.id,
        packageName: resolvedPackageName,
        billingPeriod: targetPeriod,
        amount,
        originalDueDate: dueDate,
        dueDate,
        extensionDays: 0,
        extensionNote: null,
        status: 'unpaid' satisfies InvoiceStatus,
      })
      .returning();
    created = inserted[0];
  } catch (error) {
    if (isUniqueViolationError(error)) {
      throw createBillingError(
        BILLING_ERROR_CODES.INVOICE_STATUS_CONFLICT,
        `Pelanggan sudah memiliki tagihan aktif pada periode ${targetPeriod}.`,
        409
      );
    }
    throw error;
  }

  let customerBillingStatus = customerCtx.customer.billingStatus as BillingStatus;
  if (customerCtx.customer.billingStatus === 'paid') {
    await db
      .update(customers)
      .set({ billingStatus: 'unpaid' })
      .where(eq(customers.id, customerCtx.customer.id));
    customerBillingStatus = 'unpaid';
  }

  await recordAuditLog({
    customerId: customerCtx.customer.id,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} membuat tagihan satuan ${created.invoiceNumber} untuk ${customerCtx.customer.fullName} (Rp${created.amount.toLocaleString('id-ID')}, jatuh tempo ${created.dueDate}).`,
    details: {
      source: 'billing',
      action: 'create_single_invoice',
      customerId: customerCtx.customer.id,
      actor,
      invoiceId: created.id,
      invoiceNumber: created.invoiceNumber,
      billingPeriod: created.billingPeriod,
      amount: created.amount,
      dueDate: created.dueDate,
      isAmountOverridden,
      isDueDateOverridden,
      note: cleanNote,
    },
  });

  return {
    invoice: created,
    customerBillingStatus,
    isAmountOverridden,
    isDueDateOverridden,
    note: cleanNote,
  };
}
