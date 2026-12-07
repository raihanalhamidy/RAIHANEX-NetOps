import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SQL } from 'drizzle-orm';
import {
  billingPackages,
  customers,
  invoices,
  packages,
  payments,
  type BillingPackageRow,
  type CustomerRow,
  type InvoiceRow,
  type PackageRow,
  type PaymentRow,
} from '../db/schema.js';
import { AppError } from '../utils/apiResponse.js';

interface TestStore {
  packages: PackageRow[];
  billingPackages: BillingPackageRow[];
  customers: CustomerRow[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  idSeq: number;
}

let store: TestStore;

const { mockIsolateCustomer, mockOpenIsolation, mockRecordAuditLog, mockDb } = vi.hoisted(() => ({
  mockIsolateCustomer: vi.fn(),
  mockOpenIsolation: vi.fn(),
  mockRecordAuditLog: vi.fn(async () => ({ id: 'audit-1' })),
  mockDb: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../db/index.js', () => ({
  db: mockDb,
}));

vi.mock('../adapters/network.adapter.js', () => ({
  getNetworkAdapter: () => ({
    kickPppoe: vi.fn(),
    rebootOnt: vi.fn(),
    openIsolation: mockOpenIsolation,
    isolateCustomer: mockIsolateCustomer,
    boostBandwidth: vi.fn(),
  }),
}));

vi.mock('./audit.service.js', () => ({
  recordAuditLog: mockRecordAuditLog,
}));

vi.mock('./network-mode.service.js', () => ({
  getNetworkMode: () => 'SIMULATION',
}));

import {
  computeDueDateForPeriod,
  extendInvoiceDueDate,
  generateMonthlyInvoices,
  manualIsolateCustomer,
  manualRestoreCustomer,
  markInvoicePaid,
  runOverdueAutoIsolate,
} from './billing.service.js';

type ConditionSpec =
  | { op: 'eq'; column: string; value: unknown }
  | { op: 'in'; column: string; values: unknown[] }
  | { op: 'lt'; column: string; value: unknown };

function flattenSqlChunks(node: unknown): unknown[] {
  if (!node || typeof node !== 'object') return [];
  if ('queryChunks' in node && Array.isArray((node as { queryChunks: unknown[] }).queryChunks)) {
    const out: unknown[] = [];
    for (const chunk of (node as { queryChunks: unknown[] }).queryChunks) {
      if (chunk && typeof chunk === 'object' && 'queryChunks' in chunk) {
        out.push(...flattenSqlChunks(chunk));
      } else {
        out.push(chunk);
      }
    }
    return out;
  }
  return [node];
}

function extractConditions(sqlNode?: SQL): ConditionSpec[] {
  if (!sqlNode) return [];
  const chunks = flattenSqlChunks(sqlNode);
  const conditions: ConditionSpec[] = [];

  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    if (
      chunk &&
      typeof chunk === 'object' &&
      'name' in chunk &&
      'table' in chunk &&
      typeof (chunk as { name: unknown }).name === 'string'
    ) {
      const colName = (chunk as { name: string }).name;
      const nextChunk = chunks[i + 1];
      const opText =
        nextChunk &&
        typeof nextChunk === 'object' &&
        'value' in nextChunk &&
        Array.isArray((nextChunk as { value: unknown }).value)
          ? (nextChunk as { value: string[] }).value.join('')
          : '';

      if (opText.includes(' in ')) {
        const nextVal = chunks[i + 2];
        const values: unknown[] = [];
        if (Array.isArray(nextVal)) {
          for (const el of nextVal) {
            if (el && typeof el === 'object' && 'value' in el) {
              values.push((el as { value: unknown }).value);
            } else {
              values.push(el);
            }
          }
          i += 2;
        } else if (nextVal && typeof nextVal === 'object' && 'value' in nextVal) {
          const paramVal = (nextVal as { value: unknown }).value;
          if (Array.isArray(paramVal)) {
            values.push(...paramVal);
          } else {
            values.push(paramVal);
          }
          i += 2;
        }
        conditions.push({ op: 'in', column: colName, values });
      } else if (opText.includes(' < ')) {
        const valChunk = chunks[i + 2];
        const value =
          valChunk && typeof valChunk === 'object' && 'value' in valChunk
            ? (valChunk as { value: unknown }).value
            : valChunk;
        conditions.push({ op: 'lt', column: colName, value });
        i += 2;
      } else if (opText.includes(' = ')) {
        const valChunk = chunks[i + 2];
        const value =
          valChunk && typeof valChunk === 'object' && 'value' in valChunk
            ? (valChunk as { value: unknown }).value
            : valChunk;
        conditions.push({ op: 'eq', column: colName, value });
        i += 2;
      }
    }
  }

  return conditions;
}

function snakeToCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function matchesConditions(row: Record<string, unknown>, sqlNode?: SQL): boolean {
  const conditions = extractConditions(sqlNode);
  return conditions.every((cond) => {
    const field = snakeToCamel(cond.column);
    const val = row[field];
    if (cond.op === 'eq') return val === cond.value;
    if (cond.op === 'in') return cond.values.includes(val);
    if (cond.op === 'lt') return String(val) < String(cond.value);
    return true;
  });
}

function setupMockDb() {
  mockDb.select.mockImplementation(() => ({
    from: (table: unknown) => {
      if (table === billingPackages) {
        return {
          orderBy: async () => [...store.billingPackages],
          then: (resolve: (val: BillingPackageRow[]) => void) =>
            resolve([...store.billingPackages]),
        };
      }

      if (table === customers) {
        return {
          innerJoin: (joinedTable: unknown) => {
            if (joinedTable === packages) {
              const joined = () =>
                store.customers
                  .map((customer) => {
                    const pkg = store.packages.find((p) => p.id === customer.packageId);
                    return pkg ? { customer, pkg } : null;
                  })
                  .filter((item): item is { customer: CustomerRow; pkg: PackageRow } => item !== null);

              return {
                orderBy: async () => joined(),
                where: (cond?: SQL) => {
                  const filtered = joined().filter((item) =>
                    matchesConditions(item.customer as unknown as Record<string, unknown>, cond)
                  );
                  return {
                    limit: async (n: number) => filtered.slice(0, n),
                    then: (resolve: (val: typeof filtered) => void) => resolve(filtered),
                  };
                },
              };
            }
            return { orderBy: async () => [] };
          },
          where: (cond?: SQL) => {
            const filtered = store.customers.filter((c) =>
              matchesConditions(c as unknown as Record<string, unknown>, cond)
            );
            return {
              limit: async (n: number) => filtered.slice(0, n),
              then: (resolve: (val: CustomerRow[]) => void) => resolve(filtered),
            };
          },
        };
      }

      if (table === invoices) {
        return {
          innerJoin: (joinedTable: unknown) => {
            if (joinedTable === customers) {
              return {
                where: async (cond?: SQL) =>
                  store.invoices
                    .filter((inv) =>
                      matchesConditions(inv as unknown as Record<string, unknown>, cond)
                    )
                    .map((invoice) => {
                      const customer = store.customers.find((c) => c.id === invoice.customerId)!;
                      return { invoice, customer };
                    }),
              };
            }
            return { where: async () => [] };
          },
          where: (cond?: SQL) => {
            const filtered = store.invoices.filter((inv) =>
              matchesConditions(inv as unknown as Record<string, unknown>, cond)
            );
            return {
              limit: async (n: number) => filtered.slice(0, n),
              then: (resolve: (val: InvoiceRow[]) => void) => resolve(filtered),
            };
          },
        };
      }

      return {
        where: async () => [],
      };
    },
  }));

  mockDb.insert.mockImplementation((table: unknown) => ({
    values: (input: Record<string, unknown> | Array<Record<string, unknown>>) => {
      const items = Array.isArray(input) ? input : [input];

      if (table === invoices) {
        const executeInsert = (ignoreConflict: boolean) => {
          const inserted: InvoiceRow[] = [];
          for (const item of items) {
            const duplicate = store.invoices.some(
              (inv) =>
                inv.customerId === item.customerId && inv.billingPeriod === item.billingPeriod
            );
            if (duplicate) {
              if (ignoreConflict) continue;
              throw new Error('duplicate key value violates unique constraint');
            }
            store.idSeq += 1;
            const now = new Date();
            const row: InvoiceRow = {
              id: `inv-${store.idSeq}`,
              invoiceNumber: String(item.invoiceNumber),
              customerId: String(item.customerId),
              packageName: String(item.packageName),
              billingPeriod: String(item.billingPeriod),
              amount: Number(item.amount),
              originalDueDate: String(item.originalDueDate),
              dueDate: String(item.dueDate),
              extensionDays: Number(item.extensionDays ?? 0),
              extensionNote: (item.extensionNote as string | null) ?? null,
              status: String(item.status ?? 'unpaid'),
              paidAt: (item.paidAt as Date | null) ?? null,
              createdAt: now,
              updatedAt: now,
            };
            store.invoices.push(row);
            inserted.push(row);
          }
          return inserted;
        };

        return {
          onConflictDoNothing: () => ({
            returning: async () => executeInsert(true),
          }),
          returning: async () => executeInsert(false),
        };
      }

      if (table === payments) {
        return {
          returning: async () => {
            const inserted: PaymentRow[] = items.map((item) => {
              store.idSeq += 1;
              const row: PaymentRow = {
                id: `pay-${store.idSeq}`,
                invoiceId: String(item.invoiceId),
                customerId: String(item.customerId),
                amount: Number(item.amount),
                method: String(item.method),
                reference: (item.reference as string | null) ?? null,
                note: (item.note as string | null) ?? null,
                recordedBy: String(item.recordedBy),
                paidAt: (item.paidAt as Date) ?? new Date(),
              };
              store.payments.push(row);
              return row;
            });
            return inserted;
          },
        };
      }

      return { returning: async () => [] };
    },
  }));

  mockDb.update.mockImplementation((table: unknown) => ({
    set: (values: Record<string, unknown>) => ({
      where: (cond?: SQL) => {
        const applyUpdate = () => {
          if (table === invoices) {
            const updated: InvoiceRow[] = [];
            store.invoices = store.invoices.map((inv) => {
              if (!matchesConditions(inv as unknown as Record<string, unknown>, cond)) {
                return inv;
              }
              const next: InvoiceRow = {
                ...inv,
                ...Object.fromEntries(
                  Object.entries(values).filter(([, v]) => v !== undefined)
                ),
              };
              updated.push(next);
              return next;
            });
            return updated;
          }

          if (table === customers) {
            const updated: CustomerRow[] = [];
            store.customers = store.customers.map((cust) => {
              if (!matchesConditions(cust as unknown as Record<string, unknown>, cond)) {
                return cust;
              }
              const next: CustomerRow = {
                ...cust,
                ...Object.fromEntries(
                  Object.entries(values).filter(([, v]) => v !== undefined)
                ),
              };
              updated.push(next);
              return next;
            });
            return updated;
          }

          return [];
        };

        return {
          returning: async () => applyUpdate(),
          then: (resolve: (val: unknown[]) => void) => resolve(applyUpdate()),
        };
      },
    }),
  }));
}

function seedBaseStore(): TestStore {
  const now = new Date('2026-12-01T00:00:00Z');
  return {
    idSeq: 0,
    packages: [
      { id: 'pkg-15', name: 'Home-15M', speedMbps: 15, price: 150000, createdAt: now },
      { id: 'pkg-30', name: 'Home-30M', speedMbps: 30, price: 250000, createdAt: now },
      { id: 'pkg-custom', name: 'Custom-100M', speedMbps: 100, price: 0, createdAt: now },
    ],
    billingPackages: [
      {
        id: 'bp-15',
        name: 'Home-15M',
        mikrotikProfile: 'Home-15M',
        speedMbps: 15,
        monthlyPrice: 150000,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bp-30',
        name: 'Home-30M',
        mikrotikProfile: 'Home-30M',
        speedMbps: 30,
        monthlyPrice: 250000,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    customers: [
      {
        id: 'cust-1',
        fullName: 'Budi Santoso',
        phone: '081200000001',
        address: 'Jl. Melati No. 1',
        packageId: 'pkg-15',
        pppoeUsername: 'budi@raihanex.net',
        ontSn: 'HWTC00000001',
        billingStatus: 'paid',
        billingDueDay: 5,
        createdAt: now,
      },
      {
        id: 'cust-2',
        fullName: 'Rina Marlina',
        phone: '081200000002',
        address: 'Jl. Cempaka No. 2',
        packageId: 'pkg-30',
        pppoeUsername: 'rina@raihanex.net',
        ontSn: 'ZTEG00000002',
        billingStatus: 'isolated',
        billingDueDay: 20,
        createdAt: now,
      },
      {
        id: 'cust-3',
        fullName: 'Wahyu Nugroho',
        phone: '081200000003',
        address: 'Jl. Mawar No. 3',
        packageId: 'pkg-custom',
        pppoeUsername: 'wahyu@raihanex.net',
        ontSn: 'ZTEG00000003',
        billingStatus: 'paid',
        billingDueDay: 15,
        createdAt: now,
      },
    ],
    invoices: [],
    payments: [],
  };
}

describe('billing.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = seedBaseStore();
    setupMockDb();

    mockOpenIsolation.mockImplementation(
      async (customerId: string, options?: { targetBillingStatus?: 'paid' | 'unpaid' }) => {
        const nextStatus = options?.targetBillingStatus ?? 'paid';
        store.customers = store.customers.map((c) =>
          c.id === customerId ? { ...c, billingStatus: nextStatus } : c
        );
        return {
          success: true,
          mode: 'SIMULATION',
          message: 'Isolir dibuka',
          details: { newBillingStatus: nextStatus },
        };
      }
    );

    mockIsolateCustomer.mockImplementation(async (customerId: string) => {
      store.customers = store.customers.map((c) =>
        c.id === customerId ? { ...c, billingStatus: 'isolated' } : c
      );
      return {
        success: true,
        mode: 'SIMULATION',
        message: 'Pelanggan diisolir',
        details: { newBillingStatus: 'isolated' },
      };
    });
  });

  it('1. menghitung due_date sesuai billing_due_day per pelanggan dan idempoten saat generate bulanan diulang', async () => {
    expect(computeDueDateForPeriod('2026-02', 28)).toBe('2026-02-28');
    expect(computeDueDateForPeriod('2026-12', 5)).toBe('2026-12-05');

    const firstRun = await generateMonthlyInvoices('2026-12', 'admin');

    expect(firstRun.createdCount).toBe(3);
    expect(firstRun.skippedCount).toBe(0);
    expect(firstRun.fallbackCount).toBe(1);
    expect(firstRun.warnings).toHaveLength(1);

    const budiInv = firstRun.createdInvoices.find((inv) => inv.customerId === 'cust-1');
    const rinaInv = firstRun.createdInvoices.find((inv) => inv.customerId === 'cust-2');
    const wahyuInv = firstRun.createdInvoices.find((inv) => inv.customerId === 'cust-3');

    expect(budiInv?.dueDate).toBe('2026-12-05');
    expect(budiInv?.amount).toBe(150000);
    expect(rinaInv?.dueDate).toBe('2026-12-20');
    expect(rinaInv?.amount).toBe(250000);
    expect(wahyuInv?.dueDate).toBe('2026-12-15');
    expect(wahyuInv?.amount).toBe(150000); // fallback default

    // Generate ulang di periode yang sama harus idempoten (tidak ada tagihan ganda)
    const secondRun = await generateMonthlyInvoices('2026-12', 'admin');
    expect(secondRun.createdCount).toBe(0);
    expect(secondRun.skippedCount).toBe(3);
    expect(store.invoices).toHaveLength(3);
  });

  it('2. markInvoicePaid menerapkan atomic guard 409 saat double-pay & otomatis buka isolir jika pelanggan isolated', async () => {
    const now = new Date('2026-12-01T00:00:00Z');
    store.invoices.push({
      id: 'inv-rina-1',
      invoiceNumber: 'INV-202612-0001',
      customerId: 'cust-2', // Rina status: isolated
      packageName: 'Home-30M',
      billingPeriod: '2026-12',
      amount: 250000,
      originalDueDate: '2026-12-05',
      dueDate: '2026-12-05',
      extensionDays: 0,
      extensionNote: null,
      status: 'overdue',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const [res1, res2] = await Promise.allSettled([
      markInvoicePaid('inv-rina-1', { method: 'transfer', reference: 'TRF-001', actor: 'operator1' }),
      markInvoicePaid('inv-rina-1', { method: 'transfer', reference: 'TRF-002', actor: 'operator2' }),
    ]);

    const fulfilled = [res1, res2].filter((r) => r.status === 'fulfilled');
    const rejected = [res1, res2].filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(AppError);
    expect((rejected[0].reason as AppError).statusCode).toBe(409);

    // Pembayaran tercatat sekali dan isolir dibuka otomatis sekali
    expect(store.payments).toHaveLength(1);
    expect(store.payments[0].recordedBy).toBe('operator1');
    expect(mockOpenIsolation).toHaveBeenCalledTimes(1);
    expect(mockOpenIsolation).toHaveBeenCalledWith('cust-2', {
      targetBillingStatus: 'paid',
      targetProfile: 'Home-30M',
    });

    const rina = store.customers.find((c) => c.id === 'cust-2');
    expect(rina?.billingStatus).toBe('paid');
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-2',
        eventType: 'action_executed',
      })
    );
  });

  it('3. extendInvoiceDueDate mengubah overdue -> unpaid dan otomatis buka isolir sementara untuk pelanggan isolated', async () => {
    const now = new Date('2026-12-08T05:00:00Z'); // WIB: 2026-12-08
    store.invoices.push({
      id: 'inv-rina-overdue',
      invoiceNumber: 'INV-202612-0002',
      customerId: 'cust-2', // isolated
      packageName: 'Home-30M',
      billingPeriod: '2026-12',
      amount: 250000,
      originalDueDate: '2026-12-05',
      dueDate: '2026-12-05',
      extensionDays: 0,
      extensionNote: null,
      status: 'overdue',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    });

    // Tolak jika tanggal tidak maju
    await expect(
      extendInvoiceDueDate('inv-rina-overdue', {
        newDueDate: '2026-12-05',
        actor: 'operator1',
        now,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    // Perpanjang +5 hari -> due_date menjadi 2026-12-10 (>= 2026-12-08)
    const result = await extendInvoiceDueDate('inv-rina-overdue', {
      extendDays: 5,
      note: 'Janji bayar tgl 10',
      actor: 'operator1',
      now,
    });

    expect(result.newDueDate).toBe('2026-12-10');
    expect(result.addedDays).toBe(5);
    expect(result.invoice.status).toBe('unpaid');
    expect(result.invoice.extensionDays).toBe(5);
    expect(result.invoice.extensionNote).toBe('Janji bayar tgl 10');
    expect(result.autoRestored).toBe(true);
    expect(result.customerBillingStatus).toBe('unpaid');

    expect(mockOpenIsolation).toHaveBeenCalledTimes(1);
    expect(mockOpenIsolation).toHaveBeenCalledWith('cust-2', {
      targetBillingStatus: 'unpaid',
      targetProfile: 'Home-30M',
    });
    expect(store.customers.find((c) => c.id === 'cust-2')?.billingStatus).toBe('unpaid');
  });

  it('4. runOverdueAutoIsolate hanya mengisolir invoice lewat jatuh tempo dan melewati invoice yang sudah diperpanjang', async () => {
    const checkDate = new Date('2026-12-08T05:00:00Z'); // WIB: 2026-12-08
    store.customers = store.customers.map((c) =>
      c.id === 'cust-1' || c.id === 'cust-3' ? { ...c, billingStatus: 'unpaid' } : c
    );

    store.invoices.push(
      // Invoice Budi: due_date 2026-12-05 (< 2026-12-08) -> HARUS overdue & diisolir
      {
        id: 'inv-budi-late',
        invoiceNumber: 'INV-202612-0010',
        customerId: 'cust-1',
        packageName: 'Home-15M',
        billingPeriod: '2026-12',
        amount: 150000,
        originalDueDate: '2026-12-05',
        dueDate: '2026-12-05',
        extensionDays: 0,
        extensionNote: null,
        status: 'unpaid',
        paidAt: null,
        createdAt: checkDate,
        updatedAt: checkDate,
      },
      // Invoice Wahyu: sudah diperpanjang ke 2026-12-10 (>= 2026-12-08) -> JANGAN diisolir
      {
        id: 'inv-wahyu-extended',
        invoiceNumber: 'INV-202612-0011',
        customerId: 'cust-3',
        packageName: 'Custom-100M',
        billingPeriod: '2026-12',
        amount: 150000,
        originalDueDate: '2026-12-05',
        dueDate: '2026-12-10',
        extensionDays: 5,
        extensionNote: 'Perpanjang jatuh tempo',
        status: 'unpaid',
        paidAt: null,
        createdAt: checkDate,
        updatedAt: checkDate,
      },
      // Invoice Rina: sudah overdue & pelanggan sudah isolated -> skip isolateCustomer
      {
        id: 'inv-rina-already-isolated',
        invoiceNumber: 'INV-202612-0012',
        customerId: 'cust-2',
        packageName: 'Home-30M',
        billingPeriod: '2026-12',
        amount: 250000,
        originalDueDate: '2026-12-01',
        dueDate: '2026-12-01',
        extensionDays: 0,
        extensionNote: null,
        status: 'overdue',
        paidAt: null,
        createdAt: checkDate,
        updatedAt: checkDate,
      }
    );

    const summary = await runOverdueAutoIsolate({
      actor: 'billing-scheduler',
      now: checkDate,
    });

    expect(summary.referenceDate).toBe('2026-12-08');
    expect(summary.markedOverdueCount).toBe(1);
    expect(summary.isolatedCount).toBe(1);
    expect(summary.alreadyIsolatedCount).toBe(1);
    expect(summary.isolatedCustomerIds).toEqual(['cust-1']);

    expect(mockIsolateCustomer).toHaveBeenCalledTimes(1);
    expect(mockIsolateCustomer).toHaveBeenCalledWith('cust-1');

    expect(store.invoices.find((i) => i.id === 'inv-budi-late')?.status).toBe('overdue');
    expect(store.invoices.find((i) => i.id === 'inv-wahyu-extended')?.status).toBe('unpaid');
    expect(store.customers.find((c) => c.id === 'cust-1')?.billingStatus).toBe('isolated');
    expect(store.customers.find((c) => c.id === 'cust-3')?.billingStatus).toBe('unpaid');

    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-1',
        details: expect.objectContaining({
          actor: 'billing-scheduler',
          action: 'auto_isolate',
        }),
      })
    );
  });

  it('5. manualIsolateCustomer & manualRestoreCustomer mengubah status jaringan, billingStatus, dan mencatat audit log', async () => {
    const isolateRes = await manualIsolateCustomer('cust-1', {
      reason: 'Permintaan admin terkait tunggakan',
      actor: 'admin1',
    });

    expect(isolateRes.billingStatus).toBe('isolated');
    expect(mockIsolateCustomer).toHaveBeenCalledWith('cust-1');
    expect(store.customers.find((c) => c.id === 'cust-1')?.billingStatus).toBe('isolated');
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-1',
        details: expect.objectContaining({
          action: 'manual_isolate',
          actor: 'admin1',
        }),
      })
    );

    // Tambah invoice unpaid agar manualRestoreCustomer mengembalikan status ke 'unpaid'
    const now = new Date('2026-12-08T00:00:00Z');
    store.invoices.push({
      id: 'inv-budi-open',
      invoiceNumber: 'INV-202612-0099',
      customerId: 'cust-1',
      packageName: 'Home-15M',
      billingPeriod: '2026-12',
      amount: 150000,
      originalDueDate: '2026-12-15',
      dueDate: '2026-12-15',
      extensionDays: 0,
      extensionNote: null,
      status: 'unpaid',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const restoreWithUnpaid = await manualRestoreCustomer('cust-1', {
      reason: 'Buka isolir sementara atas persetujuan NOC',
      actor: 'operator1',
    });

    expect(restoreWithUnpaid.billingStatus).toBe('unpaid');
    expect(mockOpenIsolation).toHaveBeenCalledWith('cust-1', {
      targetBillingStatus: 'unpaid',
      targetProfile: 'Home-15M',
    });

    // Jika tidak ada invoice unpaid/overdue, restore mengembalikan billingStatus ke 'paid'
    store.invoices = [];
    const restoreClean = await manualRestoreCustomer('cust-2', {
      reason: 'Konfirmasi lunas manual',
      actor: 'admin1',
    });

    expect(restoreClean.billingStatus).toBe('paid');
    expect(mockOpenIsolation).toHaveBeenCalledWith('cust-2', {
      targetBillingStatus: 'paid',
      targetProfile: 'Home-30M',
    });
  });
});
