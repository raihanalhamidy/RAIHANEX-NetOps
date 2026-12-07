import { eq } from 'drizzle-orm';
import { getNetworkAdapter, type NetworkActionResult } from '../../adapters/network.adapter.js';
import { db } from '../../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  packages,
  type BillingPackageRow,
  type CustomerRow,
  type PackageRow,
} from '../../db/schema.js';
import { AppError } from '../../utils/apiResponse.js';

export const DEFAULT_FALLBACK_MONTHLY_PRICE = 150_000;
export const DEFAULT_BILLING_DUE_DAY = 10;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const BILLING_PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const BILLING_ERROR_CODES = {
  INVALID_BILLING_PERIOD: 'BILLING_INVALID_PERIOD',
  INVALID_DATE_FORMAT: 'BILLING_INVALID_DATE_FORMAT',
  INVALID_DUE_DAY: 'BILLING_INVALID_DUE_DAY',
  INVALID_EXTEND_INPUT: 'BILLING_INVALID_EXTEND_INPUT',
  INVALID_EXTEND_DATE: 'BILLING_INVALID_EXTEND_DATE',
  RESERVED_MIKROTIK_PROFILE: 'BILLING_RESERVED_MIKROTIK_PROFILE',
  PACKAGE_NOT_FOUND: 'BILLING_PACKAGE_NOT_FOUND',
  PACKAGE_DUPLICATE: 'BILLING_PACKAGE_DUPLICATE',
  CUSTOMER_NOT_FOUND: 'BILLING_CUSTOMER_NOT_FOUND',
  INVOICE_NOT_FOUND: 'BILLING_INVOICE_NOT_FOUND',
  INVOICE_STATUS_CONFLICT: 'BILLING_INVOICE_STATUS_CONFLICT',
} as const;

export type BillingErrorCode = (typeof BILLING_ERROR_CODES)[keyof typeof BILLING_ERROR_CODES];

export class BillingError extends AppError {
  public readonly code: BillingErrorCode;

  constructor(code: BillingErrorCode, message: string, statusCode = 400) {
    super(message, statusCode);
    this.name = 'BillingError';
    this.code = code;
  }
}

export function createBillingError(
  code: BillingErrorCode,
  message: string,
  statusCode = 400
): BillingError {
  return new BillingError(code, message, statusCode);
}

export function getTodayWibDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function getCurrentBillingPeriodWib(now: Date = new Date()): string {
  return getTodayWibDateString(now).slice(0, 7);
}

export function isValidBillingPeriod(period: string): boolean {
  return BILLING_PERIOD_REGEX.test(period);
}

export function isValidDateString(dateStr: string): boolean {
  if (!ISO_DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function assertValidBillingPeriod(
  period: string,
  message = "Format billingPeriod tidak valid. Gunakan 'YYYY-MM'."
): void {
  if (!isValidBillingPeriod(period)) {
    throw createBillingError(BILLING_ERROR_CODES.INVALID_BILLING_PERIOD, message, 400);
  }
}

export function assertValidDueDay(
  dueDay: number,
  message = 'Tanggal jatuh tempo pelanggan harus berupa angka bulat 1 sampai 28.'
): void {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
    throw createBillingError(BILLING_ERROR_CODES.INVALID_DUE_DAY, message, 400);
  }
}

export function resolveSafeDueDay(dueDay: number): number {
  return Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 28
    ? dueDay
    : DEFAULT_BILLING_DUE_DAY;
}

export function normalizeActor(actor?: string, fallback = 'admin'): string {
  return actor?.trim() || fallback;
}

export function computeDueDateForPeriod(billingPeriod: string, dueDay: number): string {
  assertValidBillingPeriod(billingPeriod);
  assertValidDueDay(dueDay);
  return `${billingPeriod}-${String(dueDay).padStart(2, '0')}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  if (!isValidDateString(dateStr)) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_DATE_FORMAT,
      "Format tanggal tidak valid. Gunakan 'YYYY-MM-DD'.",
      400
    );
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}

export function diffDaysBetweenDateStrings(fromDateStr: string, toDateStr: string): number {
  if (!isValidDateString(fromDateStr) || !isValidDateString(toDateStr)) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_DATE_FORMAT,
      "Format tanggal tidak valid. Gunakan 'YYYY-MM-DD'.",
      400
    );
  }
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

export function getInvoiceNumberPrefix(billingPeriod: string): string {
  return `INV-${billingPeriod.replace('-', '')}-`;
}

export function formatInvoiceNumber(prefix: string, sequence: number): string {
  return `${prefix}${String(sequence).padStart(4, '0')}`;
}

export function findMaxInvoiceSequence(existingInvoiceNumbers: string[], prefix: string): number {
  let maxSequence = 0;
  for (const invoiceNumber of existingInvoiceNumbers) {
    if (invoiceNumber.startsWith(prefix)) {
      const seq = Number(invoiceNumber.slice(prefix.length));
      if (Number.isInteger(seq) && seq > maxSequence) {
        maxSequence = seq;
      }
    }
  }
  return maxSequence;
}

export function resolveDueDateExtensionTarget(
  currentDueDate: string,
  input: { extendDays?: number; newDueDate?: string }
): { targetDueDate: string; addedDays: number } {
  let targetDueDate: string;
  let addedDays: number;

  if (input.newDueDate) {
    if (!isValidDateString(input.newDueDate)) {
      throw createBillingError(
        BILLING_ERROR_CODES.INVALID_DATE_FORMAT,
        "Format newDueDate tidak valid. Gunakan 'YYYY-MM-DD'.",
        400
      );
    }
    targetDueDate = input.newDueDate;
    addedDays = diffDaysBetweenDateStrings(currentDueDate, targetDueDate);
  } else if (input.extendDays !== undefined) {
    if (!Number.isInteger(input.extendDays) || input.extendDays <= 0) {
      throw createBillingError(
        BILLING_ERROR_CODES.INVALID_EXTEND_INPUT,
        'extendDays harus berupa bilangan bulat positif.',
        400
      );
    }
    addedDays = input.extendDays;
    targetDueDate = addDaysToDateString(currentDueDate, addedDays);
  } else {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_EXTEND_INPUT,
      'Wajib menyertakan extendDays atau newDueDate.',
      400
    );
  }

  if (addedDays <= 0) {
    throw createBillingError(
      BILLING_ERROR_CODES.INVALID_EXTEND_DATE,
      `Tanggal jatuh tempo baru (${targetDueDate}) harus lebih maju dari jatuh tempo saat ini (${currentDueDate}).`,
      400
    );
  }

  return { targetDueDate, addedDays };
}

export function isUniqueViolationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  return code === '23505' || message.includes('unique') || message.includes('duplicate');
}

export function matchBillingPackage(
  allBillingPackages: BillingPackageRow[],
  packageName: string,
  speedMbps: number
): BillingPackageRow | null {
  const activePackages = allBillingPackages.filter((pkg) => pkg.isActive);
  const lowerName = packageName.trim().toLowerCase();

  const exactMatch = activePackages.find(
    (pkg) =>
      pkg.mikrotikProfile.trim().toLowerCase() === lowerName ||
      pkg.name.trim().toLowerCase() === lowerName
  );
  return exactMatch ?? activePackages.find((pkg) => pkg.speedMbps === speedMbps) ?? null;
}

export async function resolveOriginalMikrotikProfile(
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

export interface CustomerWithPackage {
  customer: CustomerRow;
  pkg: PackageRow;
}

export async function findCustomerWithPackage(
  customerId: string
): Promise<CustomerWithPackage | null> {
  const rows = await db
    .select({ customer: customers, pkg: packages })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .where(eq(customers.id, customerId))
    .limit(1);
  return rows[0] ?? null;
}

export async function restoreIsolatedCustomer(
  customerCtx: CustomerWithPackage,
  targetBillingStatus: 'paid' | 'unpaid'
): Promise<NetworkActionResult> {
  const targetProfile = await resolveOriginalMikrotikProfile(
    customerCtx.pkg.name,
    customerCtx.pkg.speedMbps
  );
  return getNetworkAdapter().openIsolation(customerCtx.customer.id, {
    targetBillingStatus,
    targetProfile,
  });
}

export async function throwInvoiceTransitionError(
  invoiceId: string,
  buildConflictMessage: (status: string) => string
): Promise<never> {
  const existing = await db
    .select({ id: invoices.id, status: invoices.status })
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (existing.length === 0) {
    throw createBillingError(BILLING_ERROR_CODES.INVOICE_NOT_FOUND, 'Invoice tidak ditemukan.', 404);
  }
  throw createBillingError(
    BILLING_ERROR_CODES.INVOICE_STATUS_CONFLICT,
    buildConflictMessage(existing[0].status),
    409
  );
}
