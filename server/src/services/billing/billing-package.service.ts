import { asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { billingPackages, customers, type BillingPackageRow } from '../../db/schema.js';
import { recordAuditLog } from '../audit.service.js';
import {
  BILLING_ERROR_CODES,
  assertValidDueDay,
  createBillingError,
  isUniqueViolationError,
  normalizeActor,
} from './billing.helpers.js';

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

function assertNonReservedMikrotikProfile(profile: string): void {
  if (profile.trim().toLowerCase() === 'isolir') {
    throw createBillingError(
      BILLING_ERROR_CODES.RESERVED_MIKROTIK_PROFILE,
      "Profil MikroTik 'isolir' dicadangkan sistem dan tidak dapat dijadikan paket billing.",
      400
    );
  }
}

export async function listPackages(): Promise<BillingPackageRow[]> {
  return db
    .select()
    .from(billingPackages)
    .orderBy(asc(billingPackages.speedMbps), asc(billingPackages.name));
}

export async function createPackage(input: CreateBillingPackageInput): Promise<BillingPackageRow> {
  const profile = input.mikrotikProfile.trim();
  assertNonReservedMikrotikProfile(profile);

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
      throw createBillingError(
        BILLING_ERROR_CODES.PACKAGE_DUPLICATE,
        'Nama paket atau profil MikroTik sudah terdaftar di billing_packages.',
        409
      );
    }
    throw error;
  }
}

export async function updatePackage(
  packageId: string,
  input: UpdateBillingPackageInput
): Promise<BillingPackageRow> {
  if (input.mikrotikProfile !== undefined) {
    assertNonReservedMikrotikProfile(input.mikrotikProfile);
  }

  const existing = await db
    .select()
    .from(billingPackages)
    .where(eq(billingPackages.id, packageId))
    .limit(1);

  if (existing.length === 0) {
    throw createBillingError(
      BILLING_ERROR_CODES.PACKAGE_NOT_FOUND,
      'Paket billing tidak ditemukan.',
      404
    );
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
      throw createBillingError(
        BILLING_ERROR_CODES.PACKAGE_DUPLICATE,
        'Nama paket atau profil MikroTik sudah digunakan oleh paket lain.',
        409
      );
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
    throw createBillingError(
      BILLING_ERROR_CODES.PACKAGE_NOT_FOUND,
      'Paket billing tidak ditemukan.',
      404
    );
  }

  return deleted;
}

export async function updateCustomerDueDay(
  customerId: string,
  dueDay: number,
  actorInput = 'admin'
) {
  const actor = normalizeActor(actorInput);
  assertValidDueDay(
    dueDay,
    'Tanggal jatuh tempo (billingDueDay) harus berupa angka bulat 1 sampai 28.'
  );

  const [updated] = await db
    .update(customers)
    .set({ billingDueDay: dueDay })
    .where(eq(customers.id, customerId))
    .returning();

  if (!updated) {
    throw createBillingError(
      BILLING_ERROR_CODES.CUSTOMER_NOT_FOUND,
      'Pelanggan tidak ditemukan.',
      404
    );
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
