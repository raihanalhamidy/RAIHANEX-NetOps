import { asc, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  aiActionRequests,
  aiAuditLogs,
  customers,
  networkStates,
  packages,
  tickets,
} from '../db/schema.js';
import type { BillingStatus, ScenarioTag } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';
import { evaluateCustomerAlert, type AlertSeverity } from './diagnostic.service.js';

export interface CustomerFilters {
  search?: string;
  scenario?: ScenarioTag;
  billingStatus?: BillingStatus;
}

export async function listPackages() {
  return db.select().from(packages).orderBy(asc(packages.speedMbps));
}

export async function listCustomersWithState(filters: CustomerFilters = {}) {
  const rows = await db
    .select({
      customer: customers,
      package: packages,
      networkState: networkStates,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
    .orderBy(asc(customers.fullName));

  const searchLower = filters.search?.trim().toLowerCase();

  return rows
    .filter((row) => {
      if (filters.scenario && row.networkState.scenarioTag !== filters.scenario) {
        return false;
      }
      if (filters.billingStatus && row.customer.billingStatus !== filters.billingStatus) {
        return false;
      }
      if (searchLower) {
        const haystack = [
          row.customer.fullName,
          row.customer.pppoeUsername,
          row.customer.ontSn,
          row.customer.phone,
          row.customer.address,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) {
          return false;
        }
      }
      return true;
    })
    .map((row) => ({
      ...row.customer,
      billingDueDay: row.customer.billingDueDay,
      package: row.package,
      networkState: {
        ...row.networkState,
        rxPowerDbm:
          row.networkState.rxPowerDbm !== null ? Number(row.networkState.rxPowerDbm) : null,
        currentTrafficMbps: Number(row.networkState.currentTrafficMbps),
      },
      alert: evaluateCustomerAlert(row),
    }));
}

export async function searchCustomersByQuery(query: string) {
  const trimmed = query.trim();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);

  const condition = isUuid
    ? eq(customers.id, trimmed)
    : or(
        ilike(customers.fullName, `%${trimmed}%`),
        ilike(customers.pppoeUsername, `%${trimmed}%`),
        ilike(customers.ontSn, `%${trimmed}%`)
      );

  const rows = await db
    .select({
      customer: customers,
      package: packages,
      networkState: networkStates,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
    .where(condition)
    .orderBy(asc(customers.fullName))
    .limit(10);

  return rows.map((row) => ({
    ...row.customer,
    package: row.package,
    networkState: {
      ...row.networkState,
      rxPowerDbm:
        row.networkState.rxPowerDbm !== null ? Number(row.networkState.rxPowerDbm) : null,
      currentTrafficMbps: Number(row.networkState.currentTrafficMbps),
    },
    alert: evaluateCustomerAlert(row),
  }));
}

export async function getCustomerDetail(customerId: string) {
  const rows = await db
    .select({
      customer: customers,
      package: packages,
      networkState: networkStates,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
    .where(eq(customers.id, customerId))
    .limit(1);

  if (rows.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const row = rows[0];

  const [customerTickets, pendingActions, recentAuditLogs] = await Promise.all([
    db
      .select()
      .from(tickets)
      .where(eq(tickets.customerId, customerId))
      .orderBy(desc(tickets.createdAt))
      .limit(10),
    db
      .select()
      .from(aiActionRequests)
      .where(eq(aiActionRequests.customerId, customerId))
      .orderBy(desc(aiActionRequests.createdAt))
      .limit(10),
    db
      .select()
      .from(aiAuditLogs)
      .where(eq(aiAuditLogs.customerId, customerId))
      .orderBy(desc(aiAuditLogs.createdAt))
      .limit(10),
  ]);

  return {
    ...row.customer,
    billingDueDay: row.customer.billingDueDay,
    package: row.package,
    networkState: {
      ...row.networkState,
      rxPowerDbm:
        row.networkState.rxPowerDbm !== null ? Number(row.networkState.rxPowerDbm) : null,
      currentTrafficMbps: Number(row.networkState.currentTrafficMbps),
    },
    alert: evaluateCustomerAlert(row),
    tickets: customerTickets,
    actionRequests: pendingActions,
    auditLogs: recentAuditLogs.map((log) => ({
      ...log,
      customer: {
        id: row.customer.id,
        fullName: row.customer.fullName,
        pppoeUsername: row.customer.pppoeUsername,
      },
    })),
  };
}

export interface CreateCustomerInput {
  fullName: string;
  phone: string;
  address: string;
  packageId: string;
  pppoeUsername: string;
  ontSn: string;
  billingStatus?: BillingStatus;
}

export async function createCustomer(input: CreateCustomerInput) {
  const pkgRows = await db
    .select()
    .from(packages)
    .where(eq(packages.id, input.packageId))
    .limit(1);

  if (pkgRows.length === 0) {
    throw new AppError('Paket internet tidak ditemukan.', 404);
  }

  const pkg = pkgRows[0];

  try {
    const created = await db.transaction(async (tx) => {
      const [customer] = await tx
        .insert(customers)
        .values({
          fullName: input.fullName,
          phone: input.phone,
          address: input.address,
          packageId: input.packageId,
          pppoeUsername: input.pppoeUsername,
          ontSn: input.ontSn.toUpperCase(),
          billingStatus: input.billingStatus ?? 'paid',
        })
        .returning();

      const isIsolated = customer.billingStatus !== 'paid';
      const [state] = await tx
        .insert(networkStates)
        .values({
          customerId: customer.id,
          pppoeStatus: isIsolated ? 'offline' : 'online',
          opticalStatus: 'online',
          rxPowerDbm: '-19.50',
          ontRamUsagePct: 35,
          currentTrafficMbps: isIsolated ? '0.00' : (pkg.speedMbps * 0.35).toFixed(2),
          uptimeSeconds: isIsolated ? 0 : 120,
          scenarioTag: isIsolated ? 'isolated' : 'normal',
        })
        .returning();

      return {
        ...customer,
        package: pkg,
        networkState: {
          ...state,
          rxPowerDbm: state.rxPowerDbm !== null ? Number(state.rxPowerDbm) : null,
          currentTrafficMbps: Number(state.currentTrafficMbps),
        },
      };
    });

    return created;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal membuat pelanggan.';
    if (message.includes('unique') || message.includes('duplicate')) {
      throw new AppError('PPPoE username atau SN ONT sudah terdaftar.', 409);
    }
    throw error;
  }
}

export interface UpdateCustomerInput {
  fullName?: string;
  phone?: string;
  address?: string;
  packageId?: string;
  pppoeUsername?: string;
  ontSn?: string;
  billingStatus?: BillingStatus;
}

export async function updateCustomer(customerId: string, input: UpdateCustomerInput) {
  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1);

  if (existing.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  if (input.packageId) {
    const pkg = await db
      .select()
      .from(packages)
      .where(eq(packages.id, input.packageId))
      .limit(1);
    if (pkg.length === 0) {
      throw new AppError('Paket internet tidak ditemukan.', 404);
    }
  }

  try {
    await db
      .update(customers)
      .set({
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.packageId !== undefined ? { packageId: input.packageId } : {}),
        ...(input.pppoeUsername !== undefined ? { pppoeUsername: input.pppoeUsername } : {}),
        ...(input.ontSn !== undefined ? { ontSn: input.ontSn.toUpperCase() } : {}),
        ...(input.billingStatus !== undefined ? { billingStatus: input.billingStatus } : {}),
      })
      .where(eq(customers.id, customerId));

    return getCustomerDetail(customerId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui pelanggan.';
    if (message.includes('unique') || message.includes('duplicate')) {
      throw new AppError('PPPoE username atau SN ONT sudah digunakan pelanggan lain.', 409);
    }
    throw error;
  }
}

export async function listActiveAlerts(severityFilter: 'all' | AlertSeverity = 'all') {
  const rows = await db
    .select({
      customer: customers,
      package: packages,
      networkState: networkStates,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .innerJoin(networkStates, eq(networkStates.customerId, customers.id));

  const alerts = rows
    .map(evaluateCustomerAlert)
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .filter((item) => severityFilter === 'all' || item.severity === severityFilter)
    .sort((a, b) => {
      if (a.severity !== b.severity) {
        return a.severity === 'critical' ? -1 : 1;
      }
      return a.fullName.localeCompare(b.fullName);
    });

  return alerts;
}
