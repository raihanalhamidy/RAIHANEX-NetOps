import { and, asc, desc, eq, inArray, lt } from 'drizzle-orm';
import { getNetworkAdapter, type NetworkActionResult } from '../adapters/network.adapter.js';
import { db } from '../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  packages,
  payments,
  type BillingPackageRow,
  type InvoiceRow,
  type PaymentRow,
} from '../db/schema.js';
import type { BillingStatus, InvoiceStatus, PaymentMethod } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from './audit.service.js';
import { getNetworkMode } from './network-mode.service.js';

export const DEFAULT_FALLBACK_MONTHLY_PRICE = 150_000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getTodayWibDateString(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function getCurrentBillingPeriodWib(now: Date = new Date()): string {
  return getTodayWibDateString(now).slice(0, 7);
}

export function isValidBillingPeriod(period: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(period);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function computeDueDateForPeriod(billingPeriod: string, dueDay: number): string {
  if (!isValidBillingPeriod(billingPeriod)) {
    throw new AppError("Format billingPeriod tidak valid. Gunakan 'YYYY-MM'.", 400);
  }
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
    throw new AppError('Tanggal jatuh tempo pelanggan harus berupa angka bulat 1 sampai 28.', 400);
  }
  return `${billingPeriod}-${String(dueDay).padStart(2, '0')}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  if (!isValidDateString(dateStr)) {
    throw new AppError("Format tanggal tidak valid. Gunakan 'YYYY-MM-DD'.", 400);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d) + days * DAY_MS;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function diffDaysBetweenDateStrings(fromDateStr: string, toDateStr: string): number {
  if (!isValidDateString(fromDateStr) || !isValidDateString(toDateStr)) {
    throw new AppError("Format tanggal tidak valid. Gunakan 'YYYY-MM-DD'.", 400);
  }
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

function isUniqueViolationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  return code === '23505' || message.includes('unique') || message.includes('duplicate');
}

function matchBillingPackage(
  allBillingPackages: BillingPackageRow[],
  packageName: string,
  speedMbps: number
): BillingPackageRow | null {
  const activePackages = allBillingPackages.filter((pkg) => pkg.isActive);
  const lowerName = packageName.trim().toLowerCase();

  const exactByProfileOrName = activePackages.find(
    (pkg) =>
      pkg.mikrotikProfile.trim().toLowerCase() === lowerName ||
      pkg.name.trim().toLowerCase() === lowerName
  );
  if (exactByProfileOrName) {
    return exactByProfileOrName;
  }

  const bySpeed = activePackages.find((pkg) => pkg.speedMbps === speedMbps);
  if (bySpeed) {
    return bySpeed;
  }

  return null;
}

async function resolveOriginalMikrotikProfile(
  packageName: string,
  speedMbps: number
): Promise<string> {
  const allBillingPackages = await db.select().from(billingPackages);
  const matched = matchBillingPackage(allBillingPackages, packageName, speedMbps);
  if (matched && matched.mikrotikProfile.trim().toLowerCase() !== 'isolir') {
    return matched.mikrotikProfile;
  }
  return packageName;
}

// ============================================================================
// 1. Billing Packages CRUD & Customer Due Day
// ============================================================================

export interface CreateBillingPackageInput {
  name: string;
  mikrotikProfile: string;
  speedMbps: number;
  monthlyPrice: number;
  isActive?: boolean;
}

export interface UpdateBillingPackageInput {
  name?: string;
  mikrotikProfile?: string;
  speedMbps?: number;
  monthlyPrice?: number;
  isActive?: boolean;
}

export async function listPackages(): Promise<BillingPackageRow[]> {
  return db
    .select()
    .from(billingPackages)
    .orderBy(asc(billingPackages.speedMbps), asc(billingPackages.name));
}

export async function createPackage(input: CreateBillingPackageInput): Promise<BillingPackageRow> {
  const profile = input.mikrotikProfile.trim();
  if (profile.toLowerCase() === 'isolir') {
    throw new AppError("Profil MikroTik 'isolir' dicadangkan sistem dan tidak dapat dijadikan paket billing.", 400);
  }

  try {
    const [created] = await db
      .insert(billingPackages)
      .values({
        name: input.name.trim(),
        mikrotikProfile: profile,
        speedMbps: input.speedMbps,
        monthlyPrice: input.monthlyPrice,
        isActive: input.isActive ?? true,
      })
      .returning();

    return created;
  } catch (error) {
    if (isUniqueViolationError(error)) {
      throw new AppError('Nama paket atau profil MikroTik sudah terdaftar di billing_packages.', 409);
    }
    throw error;
  }
}

export async function updatePackage(
  packageId: string,
  input: UpdateBillingPackageInput
): Promise<BillingPackageRow> {
  if (input.mikrotikProfile && input.mikrotikProfile.trim().toLowerCase() === 'isolir') {
    throw new AppError("Profil MikroTik 'isolir' dicadangkan sistem dan tidak dapat dijadikan paket billing.", 400);
  }

  const existing = await db
    .select()
    .from(billingPackages)
    .where(eq(billingPackages.id, packageId))
    .limit(1);

  if (existing.length === 0) {
    throw new AppError('Paket billing tidak ditemukan.', 404);
  }

  try {
    const [updated] = await db
      .update(billingPackages)
      .set({
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.mikrotikProfile !== undefined
          ? { mikrotikProfile: input.mikrotikProfile.trim() }
          : {}),
        ...(input.speedMbps !== undefined ? { speedMbps: input.speedMbps } : {}),
        ...(input.monthlyPrice !== undefined ? { monthlyPrice: input.monthlyPrice } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(billingPackages.id, packageId))
      .returning();

    return updated;
  } catch (error) {
    if (isUniqueViolationError(error)) {
      throw new AppError('Nama paket atau profil MikroTik sudah digunakan oleh paket lain.', 409);
    }
    throw error;
  }
}

export async function deletePackage(packageId: string): Promise<BillingPackageRow> {
  const [deleted] = await db
    .delete(billingPackages)
    .where(eq(billingPackages.id, packageId))
    .returning();

  if (!deleted) {
    throw new AppError('Paket billing tidak ditemukan.', 404);
  }

  return deleted;
}

export async function updateCustomerDueDay(
  customerId: string,
  dueDay: number,
  actor = 'admin'
) {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
    throw new AppError('Tanggal jatuh tempo (billingDueDay) harus berupa angka bulat 1 sampai 28.', 400);
  }

  const [updated] = await db
    .update(customers)
    .set({ billingDueDay: dueDay })
    .where(eq(customers.id, customerId))
    .returning();

  if (!updated) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  await recordAuditLog({
    customerId: updated.id,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actor} memperbarui tanggal jatuh tempo ${updated.fullName} menjadi tanggal ${dueDay} setiap bulan.`,
    details: {
      source: 'billing',
      action: 'update_due_day',
      actor,
      customerId: updated.id,
      billingDueDay: dueDay,
    },
  });

  return updated;
}

// ============================================================================
// 2. Generate, List, & Summary Invoices
// ============================================================================

export interface GenerateMonthlyInvoicesResult {
  billingPeriod: string;
  createdCount: number;
  skippedCount: number;
  fallbackCount: number;
  totalAmount: number;
  warnings: string[];
  createdInvoices: InvoiceRow[];
}

export async function generateMonthlyInvoices(
  billingPeriod?: string,
  actor = 'admin'
): Promise<GenerateMonthlyInvoicesResult> {
  const targetPeriod = (billingPeriod?.trim() || getCurrentBillingPeriodWib());
  if (!isValidBillingPeriod(targetPeriod)) {
    throw new AppError("Format periode billing tidak valid. Gunakan 'YYYY-MM' (contoh: 2026-12).", 400);
  }

  const [customerRows, allBillingPackages, existingPeriodInvoices] = await Promise.all([
    db
      .select({
        customer: customers,
        pkg: packages,
      })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .orderBy(asc(customers.fullName)),
    db.select().from(billingPackages),
    db
      .select({
        customerId: invoices.customerId,
        invoiceNumber: invoices.invoiceNumber,
      })
      .from(invoices)
      .where(eq(invoices.billingPeriod, targetPeriod)),
  ]);

  const existingCustomerIds = new Set(existingPeriodInvoices.map((row) => row.customerId));
  const periodCompact = targetPeriod.replace('-', '');
  const prefix = `INV-${periodCompact}-`;

  let maxSequence = 0;
  for (const row of existingPeriodInvoices) {
    if (row.invoiceNumber.startsWith(prefix)) {
      const seq = Number(row.invoiceNumber.slice(prefix.length));
      if (Number.isInteger(seq) && seq > maxSequence) {
        maxSequence = seq;
      }
    }
  }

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

    const matchedBillingPkg = matchBillingPackage(allBillingPackages, pkg.name, pkg.speedMbps);
    let amount: number;
    let resolvedPackageName: string;

    if (matchedBillingPkg) {
      amount = matchedBillingPkg.monthlyPrice;
      resolvedPackageName = matchedBillingPkg.name;
    } else {
      fallbackCount += 1;
      amount = pkg.price > 0 ? pkg.price : DEFAULT_FALLBACK_MONTHLY_PRICE;
      resolvedPackageName = pkg.name;
      warnings.push(
        `Paket '${pkg.name}' untuk ${customer.fullName} belum di-mapping di billing_packages; menggunakan harga fallback Rp${amount.toLocaleString('id-ID')}.`
      );
    }

    const safeDueDay =
      Number.isInteger(customer.billingDueDay) &&
      customer.billingDueDay >= 1 &&
      customer.billingDueDay <= 28
        ? customer.billingDueDay
        : 10;
    const dueDate = computeDueDateForPeriod(targetPeriod, safeDueDay);

    maxSequence += 1;
    const invoiceNumber = `${prefix}${String(maxSequence).padStart(4, '0')}`;

    rowsToInsert.push({
      invoiceNumber,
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
      })
      .returning();

    const actuallyCreatedCustomerIds = new Set(createdInvoices.map((inv) => inv.customerId));
    const newlySkippedByConflict = rowsToInsert.length - createdInvoices.length;
    if (newlySkippedByConflict > 0) {
      skippedCount += newlySkippedByConflict;
    }

    const customerIdsToSetUnpaid = paidCustomerIdsToMarkUnpaid.filter((id) =>
      actuallyCreatedCustomerIds.has(id)
    );
    if (customerIdsToSetUnpaid.length > 0) {
      await db
        .update(customers)
        .set({ billingStatus: 'unpaid' })
        .where(inArray(customers.id, customerIdsToSetUnpaid));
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

export interface ListInvoicesFilters {
  status?: InvoiceStatus;
  period?: string;
  customerId?: string;
  search?: string;
}

export async function listInvoices(filters: ListInvoicesFilters = {}) {
  if (filters.period && !isValidBillingPeriod(filters.period)) {
    throw new AppError("Format filter period tidak valid. Gunakan 'YYYY-MM'.", 400);
  }

  const conditions = [];
  if (filters.status) {
    conditions.push(eq(invoices.status, filters.status));
  }
  if (filters.period) {
    conditions.push(eq(invoices.billingPeriod, filters.period));
  }
  if (filters.customerId) {
    conditions.push(eq(invoices.customerId, filters.customerId));
  }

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
    ? rows.filter((row) => {
        const haystack = [
          row.invoice.invoiceNumber,
          row.invoice.packageName,
          row.invoice.billingPeriod,
          row.customer.fullName,
          row.customer.pppoeUsername,
          row.customer.phone,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(searchLower);
      })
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
  if (period && !isValidBillingPeriod(period)) {
    throw new AppError("Format period tidak valid. Gunakan 'YYYY-MM'.", 400);
  }

  const [invoiceRows, customerRows] = await Promise.all([
    period
      ? db.select().from(invoices).where(eq(invoices.billingPeriod, period))
      : db.select().from(invoices),
    db
      .select({
        id: customers.id,
        billingStatus: customers.billingStatus,
      })
      .from(customers),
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

  const isolatedCustomersCount = customerRows.filter((c) => c.billingStatus === 'isolated').length;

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
    isolatedCustomersCount,
    totalCustomersCount: customerRows.length,
  };
}

// ============================================================================
// 3. Payment & Void Invoice
// ============================================================================

export interface MarkInvoicePaidInput {
  amount?: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
  actor: string;
}

export async function markInvoicePaid(invoiceId: string, input: MarkInvoicePaidInput) {
  const actor = input.actor.trim() || 'admin';
  const now = new Date();

  const updatedRows = await db
    .update(invoices)
    .set({
      status: 'paid',
      paidAt: now,
      updatedAt: now,
    })
    .where(and(eq(invoices.id, invoiceId), inArray(invoices.status, ['unpaid', 'overdue'])))
    .returning();

  if (updatedRows.length === 0) {
    const existing = await db
      .select({ id: invoices.id, status: invoices.status })
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (existing.length === 0) {
      throw new AppError('Invoice tidak ditemukan.', 404);
    }

    throw new AppError(
      `Invoice sudah berstatus '${existing[0].status}' dan tidak dapat dibayar ulang.`,
      409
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

  const [customerRows, remainingOpenInvoices] = await Promise.all([
    db
      .select({
        customer: customers,
        pkg: packages,
      })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .where(eq(customers.id, paidInvoice.customerId))
      .limit(1),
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

  const customerCtx = customerRows[0];
  let autoRestored = false;
  let restorationResult: NetworkActionResult | null = null;
  let customerBillingStatus: BillingStatus =
    (customerCtx?.customer.billingStatus as BillingStatus | undefined) ?? 'paid';

  if (customerCtx && remainingOpenInvoices.length === 0) {
    if (customerCtx.customer.billingStatus === 'isolated') {
      const targetProfile = await resolveOriginalMikrotikProfile(
        customerCtx.pkg.name,
        customerCtx.pkg.speedMbps
      );
      const adapter = getNetworkAdapter();
      restorationResult = await adapter.openIsolation(customerCtx.customer.id, {
        targetBillingStatus: 'paid',
        targetProfile,
      });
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

  return {
    invoice: paidInvoice,
    payment,
    autoRestored,
    restorationResult,
    customerBillingStatus,
  };
}

export async function voidInvoice(
  invoiceId: string,
  input: { reason?: string; actor: string }
) {
  const actor = input.actor.trim() || 'admin';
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
    const existing = await db
      .select({ id: invoices.id, status: invoices.status })
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (existing.length === 0) {
      throw new AppError('Invoice tidak ditemukan.', 404);
    }

    throw new AppError(
      `Invoice berstatus '${existing[0].status}' tidak dapat dibatalkan (void).`,
      409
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

// ============================================================================
// 4. Extend Due Date (Perpanjang Jatuh Tempo + Auto-Restore Sementara)
// ============================================================================

export interface ExtendInvoiceDueDateInput {
  extendDays?: number;
  newDueDate?: string;
  note?: string;
  actor: string;
  now?: Date;
}

export async function extendInvoiceDueDate(
  invoiceId: string,
  input: ExtendInvoiceDueDateInput
) {
  const actor = input.actor.trim() || 'admin';
  const now = input.now ?? new Date();

  const invoiceRows = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (invoiceRows.length === 0) {
    throw new AppError('Invoice tidak ditemukan.', 404);
  }

  const currentInvoice = invoiceRows[0];
  if (currentInvoice.status !== 'unpaid' && currentInvoice.status !== 'overdue') {
    throw new AppError(
      `Invoice berstatus '${currentInvoice.status}' tidak dapat diperpanjang jatuh temponya.`,
      409
    );
  }

  let targetDueDate: string;
  let addedDays: number;

  if (input.newDueDate) {
    if (!isValidDateString(input.newDueDate)) {
      throw new AppError("Format newDueDate tidak valid. Gunakan 'YYYY-MM-DD'.", 400);
    }
    targetDueDate = input.newDueDate;
    addedDays = diffDaysBetweenDateStrings(currentInvoice.dueDate, targetDueDate);
  } else if (input.extendDays !== undefined) {
    if (!Number.isInteger(input.extendDays) || input.extendDays <= 0) {
      throw new AppError('extendDays harus berupa bilangan bulat positif.', 400);
    }
    addedDays = input.extendDays;
    targetDueDate = addDaysToDateString(currentInvoice.dueDate, addedDays);
  } else {
    throw new AppError('Wajib menyertakan extendDays atau newDueDate.', 400);
  }

  if (addedDays <= 0) {
    throw new AppError(
      `Tanggal jatuh tempo baru (${targetDueDate}) harus lebih maju dari jatuh tempo saat ini (${currentInvoice.dueDate}).`,
      400
    );
  }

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

  const [customerRows, remainingOverdueInvoices] = await Promise.all([
    db
      .select({
        customer: customers,
        pkg: packages,
      })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .where(eq(customers.id, currentInvoice.customerId))
      .limit(1),
    db
      .select({ id: invoices.id })
      .from(invoices)
      .where(
        and(
          eq(invoices.customerId, currentInvoice.customerId),
          eq(invoices.status, 'overdue')
        )
      ),
  ]);

  const customerCtx = customerRows[0];
  let autoRestored = false;
  let restorationResult: NetworkActionResult | null = null;
  let customerBillingStatus: BillingStatus =
    (customerCtx?.customer.billingStatus as BillingStatus | undefined) ?? 'unpaid';

  if (
    customerCtx &&
    customerCtx.customer.billingStatus === 'isolated' &&
    remainingOverdueInvoices.length === 0
  ) {
    const targetProfile = await resolveOriginalMikrotikProfile(
      customerCtx.pkg.name,
      customerCtx.pkg.speedMbps
    );
    const adapter = getNetworkAdapter();
    restorationResult = await adapter.openIsolation(customerCtx.customer.id, {
      targetBillingStatus: 'unpaid',
      targetProfile,
    });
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

// ============================================================================
// 5. Manual Isolate & Manual Restore Customer
// ============================================================================

export interface ManualBillingCustomerActionInput {
  reason?: string;
  actor: string;
}

export async function manualIsolateCustomer(
  customerId: string,
  input: ManualBillingCustomerActionInput
) {
  const actor = input.actor.trim() || 'admin';
  const reason = input.reason?.trim() || null;

  const customerRows = await db
    .select({
      customer: customers,
      pkg: packages,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .where(eq(customers.id, customerId))
    .limit(1);

  if (customerRows.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const { customer } = customerRows[0];
  const adapter = getNetworkAdapter();
  const mode = getNetworkMode();

  let result: NetworkActionResult;
  try {
    result = await adapter.isolateCustomer(customer.id);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Gagal mengeksekusi isolir manual.';

    try {
      await recordAuditLog({
        customerId: customer.id,
        sessionId: null,
        eventType: 'action_executed',
        summary: `${actor} gagal melakukan isolir manual untuk ${customer.fullName}: ${errorMessage}`,
        details: {
          source: 'billing_manual',
          action: 'manual_isolate',
          event: 'failed',
          actor,
          reason,
          mode,
          error: errorMessage,
        },
      });
    } catch {
      // Jangan tutupi error eksekusi asli
    }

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
  const actor = input.actor.trim() || 'admin';
  const reason = input.reason?.trim() || null;

  const [customerRows, openInvoices] = await Promise.all([
    db
      .select({
        customer: customers,
        pkg: packages,
      })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .where(eq(customers.id, customerId))
      .limit(1),
    db
      .select({ id: invoices.id })
      .from(invoices)
      .where(
        and(
          eq(invoices.customerId, customerId),
          inArray(invoices.status, ['unpaid', 'overdue'])
        )
      ),
  ]);

  if (customerRows.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const { customer, pkg } = customerRows[0];
  const targetBillingStatus: 'paid' | 'unpaid' = openInvoices.length > 0 ? 'unpaid' : 'paid';
  const targetProfile = await resolveOriginalMikrotikProfile(pkg.name, pkg.speedMbps);
  const adapter = getNetworkAdapter();
  const mode = getNetworkMode();

  let result: NetworkActionResult;
  try {
    result = await adapter.openIsolation(customer.id, {
      targetBillingStatus,
      targetProfile,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Gagal membuka isolir secara manual.';

    try {
      await recordAuditLog({
        customerId: customer.id,
        sessionId: null,
        eventType: 'action_executed',
        summary: `${actor} gagal membuka isolir manual untuk ${customer.fullName}: ${errorMessage}`,
        details: {
          source: 'billing_manual',
          action: 'manual_restore',
          event: 'failed',
          actor,
          reason,
          targetBillingStatus,
          targetProfile,
          mode,
          error: errorMessage,
        },
      });
    } catch {
      // Jangan tutupi error eksekusi asli
    }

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

// ============================================================================
// 6. Auto-Isolir Overdue Invoices
// ============================================================================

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

export async function runOverdueAutoIsolate(
  options: RunOverdueAutoIsolateOptions = {}
): Promise<RunOverdueAutoIsolateResult> {
  const now = options.now ?? new Date();
  const referenceDate = getTodayWibDateString(now);
  const actor = options.actor?.trim() || 'billing-scheduler';

  const overdueRows = await db
    .select({
      invoice: invoices,
      customer: customers,
    })
    .from(invoices)
    .innerJoin(customers, eq(invoices.customerId, customers.id))
    .where(
      and(
        inArray(invoices.status, ['unpaid', 'overdue']),
        lt(invoices.dueDate, referenceDate)
      )
    );

  const unpaidIdsToMarkOverdue = overdueRows
    .filter((row) => row.invoice.status === 'unpaid')
    .map((row) => row.invoice.id);

  let markedOverdueCount = 0;
  if (unpaidIdsToMarkOverdue.length > 0) {
    const markedRows = await db
      .update(invoices)
      .set({
        status: 'overdue',
        updatedAt: now,
      })
      .where(inArray(invoices.id, unpaidIdsToMarkOverdue))
      .returning({ id: invoices.id });
    markedOverdueCount = markedRows.length;
  }

  const byCustomer = new Map<
    string,
    {
      customer: (typeof overdueRows)[number]['customer'];
      invoices: InvoiceRow[];
    }
  >();

  for (const row of overdueRows) {
    const existing = byCustomer.get(row.customer.id);
    if (existing) {
      existing.invoices.push(row.invoice);
    } else {
      byCustomer.set(row.customer.id, {
        customer: row.customer,
        invoices: [row.invoice],
      });
    }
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
      const errorMessage =
        error instanceof Error ? error.message : 'Gagal menjalankan auto-isolir.';
      errors.push({
        customerId: customer.id,
        fullName: customer.fullName,
        error: errorMessage,
      });

      try {
        await recordAuditLog({
          customerId: customer.id,
          sessionId: null,
          eventType: 'action_executed',
          summary: `Auto-isolir gagal untuk ${customer.fullName} (${invoiceNumbers.join(', ')}): ${errorMessage}`,
          details: {
            source: 'billing_auto_isolate',
            action: 'auto_isolate',
            event: 'failed',
            actor,
            mode,
            referenceDate,
            overdueInvoiceIds: invoiceIds,
            overdueInvoiceNumbers: invoiceNumbers,
            error: errorMessage,
          },
        });
      } catch {
        // Lanjutkan isolir pelanggan berikutnya meskipun pencatatan audit gagal
      }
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
