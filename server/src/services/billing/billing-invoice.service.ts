import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  packages,
  payments,
  type InvoiceRow,
  type PaymentRow,
} from '../../db/schema.js';
import type { InvoiceStatus } from '../../types/domain.js';
import { recordAuditLog } from '../audit.service.js';
import {
  DEFAULT_FALLBACK_MONTHLY_PRICE,
  assertValidBillingPeriod,
  computeDueDateForPeriod,
  findMaxInvoiceSequence,
  formatInvoiceNumber,
  getCurrentBillingPeriodWib,
  getInvoiceNumberPrefix,
  matchBillingPackage,
  normalizeActor,
  resolveSafeDueDay,
} from './billing.helpers.js';

export {
  extendInvoiceDueDate,
  markInvoicePaid,
  voidInvoice,
  type ExtendInvoiceDueDateInput,
  type MarkInvoicePaidInput,
} from './billing-payment.service.js';

export interface GenerateMonthlyInvoicesResult {
  billingPeriod: string;
  createdCount: number;
  skippedCount: number;
  fallbackCount: number;
  totalAmount: number;
  warnings: string[];
  createdInvoices: InvoiceRow[];
}

export interface ListInvoicesFilters {
  status?: InvoiceStatus;
  period?: string;
  customerId?: string;
  search?: string;
}

export async function generateMonthlyInvoices(
  billingPeriod?: string,
  actorInput = 'admin'
): Promise<GenerateMonthlyInvoicesResult> {
  const actor = normalizeActor(actorInput);
  const targetPeriod = billingPeriod?.trim() || getCurrentBillingPeriodWib();
  assertValidBillingPeriod(
    targetPeriod,
    "Format periode billing tidak valid. Gunakan 'YYYY-MM' (contoh: 2026-12)."
  );

  const [customerRows, allBillingPackages, existingPeriodInvoices] = await Promise.all([
    db
      .select({ customer: customers, pkg: packages })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .orderBy(asc(customers.fullName)),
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

  const existingCustomerIds = new Set(
    existingPeriodInvoices.filter((row) => row.status !== 'void').map((row) => row.customerId)
  );
  const prefix = getInvoiceNumberPrefix(targetPeriod);
  let maxSequence = findMaxInvoiceSequence(
    existingPeriodInvoices.map((row) => row.invoiceNumber),
    prefix
  );

  const warnings: string[] = [];
  let skippedCount = 0;
  let fallbackCount = 0;
  const rowsToInsert: Array<{
    invoiceNumber: string;
    customerId: string;
    packageName: string;
    billingPeriod: string;
    amount: number;
    originalDueDate: string;
    dueDate: string;
    extensionDays: number;
    extensionNote: string | null;
    status: InvoiceStatus;
  }> = [];
  const paidCustomerIdsToMarkUnpaid: string[] = [];

  for (const { customer, pkg } of customerRows) {
    if (existingCustomerIds.has(customer.id)) {
      skippedCount += 1;
      continue;
    }

    const matchedPkg = matchBillingPackage(allBillingPackages, pkg.name, pkg.speedMbps);
    const amount = matchedPkg
      ? matchedPkg.monthlyPrice
      : pkg.price > 0
        ? pkg.price
        : DEFAULT_FALLBACK_MONTHLY_PRICE;
    const resolvedPackageName = matchedPkg ? matchedPkg.name : pkg.name;

    if (!matchedPkg) {
      fallbackCount += 1;
      warnings.push(
        `Paket '${pkg.name}' untuk ${customer.fullName} belum di-mapping di billing_packages; menggunakan harga fallback Rp${amount.toLocaleString('id-ID')}.`
      );
    }

    const dueDate = computeDueDateForPeriod(targetPeriod, resolveSafeDueDay(customer.billingDueDay));
    maxSequence += 1;

    rowsToInsert.push({
      invoiceNumber: formatInvoiceNumber(prefix, maxSequence),
      customerId: customer.id,
      packageName: resolvedPackageName,
      billingPeriod: targetPeriod,
      amount,
      originalDueDate: dueDate,
      dueDate,
      extensionDays: 0,
      extensionNote: null,
      status: 'unpaid',
    });

    if (customer.billingStatus === 'paid') {
      paidCustomerIdsToMarkUnpaid.push(customer.id);
    }
  }

  let createdInvoices: InvoiceRow[] = [];
  if (rowsToInsert.length > 0) {
    createdInvoices = await db
      .insert(invoices)
      .values(rowsToInsert)
      .onConflictDoNothing({
        target: [invoices.customerId, invoices.billingPeriod],
        where: sql`${invoices.status} <> 'void'`,
      })
      .returning();

    const createdCustomerIds = new Set(createdInvoices.map((inv) => inv.customerId));
    skippedCount += rowsToInsert.length - createdInvoices.length;

    const toMarkUnpaid = paidCustomerIdsToMarkUnpaid.filter((id) => createdCustomerIds.has(id));
    if (toMarkUnpaid.length > 0) {
      await db
        .update(customers)
        .set({ billingStatus: 'unpaid' })
        .where(inArray(customers.id, toMarkUnpaid));
    }
  }

  const totalAmount = createdInvoices.reduce((sum, inv) => sum + inv.amount, 0);

  await recordAuditLog({
    customerId: null,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} men-generate ${createdInvoices.length} invoice periode ${targetPeriod} (dilewati: ${skippedCount}, fallback harga: ${fallbackCount}).`,
    details: {
      source: 'billing',
      action: 'generate_invoices',
      actor,
      billingPeriod: targetPeriod,
      createdCount: createdInvoices.length,
      skippedCount,
      fallbackCount,
      totalAmount,
      warnings,
    },
  });

  return {
    billingPeriod: targetPeriod,
    createdCount: createdInvoices.length,
    skippedCount,
    fallbackCount,
    totalAmount,
    warnings,
    createdInvoices,
  };
}

export async function listInvoices(filters: ListInvoicesFilters = {}) {
  if (filters.period) {
    assertValidBillingPeriod(filters.period, "Format filter period tidak valid. Gunakan 'YYYY-MM'.");
  }

  const conditions = [];
  if (filters.status) conditions.push(eq(invoices.status, filters.status));
  if (filters.period) conditions.push(eq(invoices.billingPeriod, filters.period));
  if (filters.customerId) conditions.push(eq(invoices.customerId, filters.customerId));

  const baseQuery = db
    .select({
      invoice: invoices,
      customer: {
        id: customers.id,
        fullName: customers.fullName,
        pppoeUsername: customers.pppoeUsername,
        phone: customers.phone,
        billingStatus: customers.billingStatus,
        billingDueDay: customers.billingDueDay,
      },
    })
    .from(invoices)
    .innerJoin(customers, eq(invoices.customerId, customers.id));

  const rows =
    conditions.length > 0
      ? await baseQuery
          .where(and(...conditions))
          .orderBy(desc(invoices.billingPeriod), asc(invoices.dueDate), desc(invoices.createdAt))
      : await baseQuery.orderBy(
          desc(invoices.billingPeriod),
          asc(invoices.dueDate),
          desc(invoices.createdAt)
        );

  const searchLower = filters.search?.trim().toLowerCase();
  const filteredRows = searchLower
    ? rows.filter((row) =>
        [
          row.invoice.invoiceNumber,
          row.invoice.packageName,
          row.invoice.billingPeriod,
          row.customer.fullName,
          row.customer.pppoeUsername,
          row.customer.phone,
        ]
          .join(' ')
          .toLowerCase()
          .includes(searchLower)
      )
    : rows;

  const invoiceIds = filteredRows.map((row) => row.invoice.id);
  const paymentRows =
    invoiceIds.length > 0
      ? await db
          .select()
          .from(payments)
          .where(inArray(payments.invoiceId, invoiceIds))
          .orderBy(desc(payments.paidAt))
      : [];

  const paymentsByInvoiceId = new Map<string, PaymentRow[]>();
  for (const payment of paymentRows) {
    const existing = paymentsByInvoiceId.get(payment.invoiceId) ?? [];
    existing.push(payment);
    paymentsByInvoiceId.set(payment.invoiceId, existing);
  }

  return filteredRows.map((row) => ({
    ...row.invoice,
    customer: row.customer,
    payments: paymentsByInvoiceId.get(row.invoice.id) ?? [],
  }));
}

export async function getBillingSummary(period?: string) {
  if (period) {
    assertValidBillingPeriod(period, "Format period tidak valid. Gunakan 'YYYY-MM'.");
  }

  const [invoiceRows, customerRows] = await Promise.all([
    period
      ? db.select().from(invoices).where(eq(invoices.billingPeriod, period))
      : db.select().from(invoices),
    db.select({ id: customers.id, billingStatus: customers.billingStatus }).from(customers),
  ]);

  let totalBilledAmount = 0;
  let totalPaidAmount = 0;
  let totalOutstandingAmount = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let overdueCount = 0;
  let voidCount = 0;

  for (const inv of invoiceRows) {
    if (inv.status === 'void') {
      voidCount += 1;
      continue;
    }
    totalBilledAmount += inv.amount;
    if (inv.status === 'paid') {
      paidCount += 1;
      totalPaidAmount += inv.amount;
    } else if (inv.status === 'overdue') {
      overdueCount += 1;
      totalOutstandingAmount += inv.amount;
    } else {
      unpaidCount += 1;
      totalOutstandingAmount += inv.amount;
    }
  }

  return {
    period: period ?? null,
    totalInvoices: paidCount + unpaidCount + overdueCount,
    totalBilledAmount,
    totalPaidAmount,
    totalOutstandingAmount,
    paidCount,
    unpaidCount,
    overdueCount,
    voidCount,
    isolatedCustomersCount: customerRows.filter((c) => c.billingStatus === 'isolated').length,
    totalCustomersCount: customerRows.length,
  };
}
