import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SQL } from 'drizzle-orm';
import {
  billingPackages,
  billingSettings,
  customers,
  invoices,
  packages,
  type BillingPackageRow,
  type BillingSettingsRow,
  type CustomerRow,
  type InvoiceRow,
  type PackageRow,
} from '../db/schema.js';
import { AppError } from '../utils/apiResponse.js';

interface Stage3aTestStore {
  packages: PackageRow[];
  billingPackages: BillingPackageRow[];
  customers: CustomerRow[];
  invoices: InvoiceRow[];
  billingSettings: BillingSettingsRow[];
  idSeq: number;
}

let store: Stage3aTestStore;

const { mockRecordAuditLog, mockDb } = vi.hoisted(() => ({
  mockRecordAuditLog: vi.fn(async () => ({ id: 'audit-1' })),
  mockDb: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../db/index.js', () => ({
  db: mockDb,
}));

vi.mock('../adapters/network.adapter.js', () => ({
  getNetworkAdapter: () => ({
    kickPppoe: vi.fn(),
    rebootOnt: vi.fn(),
    openIsolation: vi.fn(),
    isolateCustomer: vi.fn(),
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
  createSingleInvoice,
  generateMonthlyInvoices,
  getBillingSettings,
  updateBillingSettings,
} from './billing.service.js';
import {
  evaluateAndRunAutoGenerate,
  getBillingSchedulerStatus,
  startBillingScheduler,
  stopBillingScheduler,
} from './billing-scheduler.service.js';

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

function snakeToCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function matchesConditions(row: Record<string, unknown>, sqlNode?: SQL): boolean {
  if (!sqlNode) return true;
  const chunks = flattenSqlChunks(sqlNode);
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
      const valChunk = chunks[i + 2];
      const val =
        valChunk && typeof valChunk === 'object' && 'value' in valChunk
          ? (valChunk as { value: unknown }).value
          : valChunk;
      const fieldVal = row[snakeToCamel(colName)];

      if (opText.includes(' = ') && fieldVal !== val) return false;
      if (opText.includes(' < ') && !(String(fieldVal) < String(val))) return false;
      if (opText.includes(' in ') && Array.isArray(val) && !val.includes(fieldVal)) return false;
      i += 2;
    }
  }
  return true;
}

function setupMockDb() {
  mockDb.select.mockImplementation(() => ({
    from: (table: unknown) => {
      if (table === billingPackages) {
        return {
          then: (resolve: (val: BillingPackageRow[]) => void) =>
            resolve([...store.billingPackages]),
        };
      }

      if (table === billingSettings) {
        return {
          where: (cond?: SQL) => {
            const filtered = store.billingSettings.filter((row) =>
              matchesConditions(row as unknown as Record<string, unknown>, cond)
            );
            return {
              limit: async (n: number) => filtered.slice(0, n),
            };
          },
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
                  .filter((x): x is { customer: CustomerRow; pkg: PackageRow } => x !== null);

              return {
                orderBy: async () => joined(),
                where: (cond?: SQL) => {
                  const filtered = joined().filter((item) =>
                    matchesConditions(item.customer as unknown as Record<string, unknown>, cond)
                  );
                  return {
                    limit: async (n: number) => filtered.slice(0, n),
                  };
                },
              };
            }
            return { orderBy: async () => [] };
          },
        };
      }

      if (table === invoices) {
        return {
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

      return { where: async () => [] };
    },
  }));

  mockDb.insert.mockImplementation((table: unknown) => ({
    values: (input: Record<string, unknown> | Array<Record<string, unknown>>) => {
      const items = Array.isArray(input) ? input : [input];

      if (table === invoices) {
        const executeInsert = (ignoreConflict: boolean) => {
          const inserted: InvoiceRow[] = [];
          for (const item of items) {
            const activeDuplicate = store.invoices.some(
              (inv) =>
                inv.status !== 'void' &&
                inv.customerId === item.customerId &&
                inv.billingPeriod === item.billingPeriod
            );
            if (activeDuplicate) {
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
          onConflictDoNothing: () => ({ returning: async () => executeInsert(true) }),
          returning: async () => executeInsert(false),
        };
      }

      if (table === billingSettings) {
        const executeSettingsInsert = (ignoreConflict: boolean) => {
          const inserted: BillingSettingsRow[] = [];
          for (const item of items) {
            const exists = store.billingSettings.some((s) => s.id === item.id);
            if (exists) {
              if (ignoreConflict) continue;
              throw new Error('duplicate key value violates unique constraint');
            }
            const row: BillingSettingsRow = {
              id: String(item.id ?? 'default'),
              autoGenerateEnabled: Boolean(item.autoGenerateEnabled ?? false),
              autoGenerateDay: Number(item.autoGenerateDay ?? 1),
              lastAutoGeneratedPeriod: (item.lastAutoGeneratedPeriod as string | null) ?? null,
              autoIsolateEnabled: Boolean(item.autoIsolateEnabled ?? true),
              autoIsolateIntervalMinutes: Number(item.autoIsolateIntervalMinutes ?? 15),
              updatedBy: (item.updatedBy as string | null) ?? null,
              updatedAt: new Date(),
            };
            store.billingSettings.push(row);
            inserted.push(row);
          }
          return inserted;
        };

        return {
          onConflictDoNothing: () => ({ returning: async () => executeSettingsInsert(true) }),
          returning: async () => executeSettingsInsert(false),
        };
      }

      return { returning: async () => [] };
    },
  }));

  mockDb.update.mockImplementation((table: unknown) => ({
    set: (values: Record<string, unknown>) => ({
      where: (cond?: SQL) => {
        if (table === customers) {
          const updated: CustomerRow[] = [];
          store.customers = store.customers.map((row) => {
            if (matchesConditions(row as unknown as Record<string, unknown>, cond)) {
              const next = { ...row, ...values };
              updated.push(next);
              return next;
            }
            return row;
          });
          return Promise.resolve(updated);
        }

        if (table === billingSettings) {
          const updated: BillingSettingsRow[] = [];
          store.billingSettings = store.billingSettings.map((row) => {
            if (matchesConditions(row as unknown as Record<string, unknown>, cond)) {
              const next = { ...row, ...values };
              updated.push(next);
              return next;
            }
            return row;
          });
          return { returning: async () => updated };
        }

        return { returning: async () => [] };
      },
    }),
  }));
}

function seedStore() {
  const now = new Date('2026-12-01T00:00:00Z');
  store = {
    idSeq: 0,
    packages: [
      { id: 'pkg-1', name: 'Home-15M', speedMbps: 15, price: 150000, createdAt: now },
      { id: 'pkg-2', name: 'Home-30M', speedMbps: 30, price: 250000, createdAt: now },
    ],
    billingPackages: [
      {
        id: 'bp-1',
        name: 'Home-15M',
        mikrotikProfile: 'Home-15M',
        speedMbps: 15,
        monthlyPrice: 165000,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    customers: [
      {
        id: 'cust-1',
        fullName: 'Budi Santoso',
        phone: '08120001',
        address: 'Jl. Melati 1',
        packageId: 'pkg-1',
        pppoeUsername: 'budi@net',
        ontSn: 'SN001',
        billingStatus: 'paid',
        billingDueDay: 12,
        createdAt: now,
      },
      {
        id: 'cust-2',
        fullName: 'Rina Marlina',
        phone: '08120002',
        address: 'Jl. Kenanga 2',
        packageId: 'pkg-2',
        pppoeUsername: 'rina@net',
        ontSn: 'SN002',
        billingStatus: 'unpaid',
        billingDueDay: 20,
        createdAt: now,
      },
    ],
    invoices: [],
    billingSettings: [],
  };
}

describe('Billing Stage 3A — Single Invoice, Void Re-issue, Settings & Scheduler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    seedStore();
    setupMockDb();
  });

  afterEach(() => {
    stopBillingScheduler();
    vi.useRealTimers();
  });

  it('1. createSingleInvoice memakai default paket & jatuh tempo, mengubah paid -> unpaid, dan mencatat audit log', async () => {
    const res = await createSingleInvoice({
      customerId: 'cust-1',
      billingPeriod: '2026-12',
      actor: 'operator1',
    });

    expect(res.invoice.invoiceNumber).toBe('INV-202612-0001');
    expect(res.invoice.amount).toBe(165000);
    expect(res.invoice.originalDueDate).toBe('2026-12-12');
    expect(res.invoice.dueDate).toBe('2026-12-12');
    expect(res.invoice.status).toBe('unpaid');
    expect(res.customerBillingStatus).toBe('unpaid');
    expect(res.isAmountOverridden).toBe(false);
    expect(res.isDueDateOverridden).toBe(false);
    expect(store.customers[0].billingStatus).toBe('unpaid');

    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-1',
        details: expect.objectContaining({
          action: 'create_single_invoice',
          actor: 'operator1',
          isAmountOverridden: false,
          isDueDateOverridden: false,
          note: null,
        }),
      })
    );
  });

  it('2. createSingleInvoice mendukung override nominal & jatuh tempo, menolak 404/409, dan sukses terbit ulang setelah void', async () => {
    await expect(
      createSingleInvoice({ customerId: 'cust-missing', billingPeriod: '2026-12' })
    ).rejects.toMatchObject({ statusCode: 404 } satisfies Partial<AppError>);

    const overrideRes = await createSingleInvoice({
      customerId: 'cust-2',
      billingPeriod: '2026-12',
      amount: 199000,
      dueDate: '2026-12-25',
      note: 'Diskon instalasi bulan pertama',
      actor: 'admin1',
    });

    expect(overrideRes.invoice.invoiceNumber).toBe('INV-202612-0001');
    expect(overrideRes.invoice.amount).toBe(199000);
    expect(overrideRes.invoice.originalDueDate).toBe('2026-12-25');
    expect(overrideRes.invoice.dueDate).toBe('2026-12-25');
    expect(overrideRes.isAmountOverridden).toBe(true);
    expect(overrideRes.isDueDateOverridden).toBe(true);
    expect(overrideRes.note).toBe('Diskon instalasi bulan pertama');

    await expect(
      createSingleInvoice({ customerId: 'cust-2', billingPeriod: '2026-12' })
    ).rejects.toMatchObject({ statusCode: 409 } satisfies Partial<AppError>);

    // Void tagihan lama lalu terbitkan ulang pada periode yang sama -> nomor urut lanjut 0002
    store.invoices[0].status = 'void';
    const reissued = await createSingleInvoice({
      customerId: 'cust-2',
      billingPeriod: '2026-12',
      actor: 'admin1',
    });

    expect(reissued.invoice.invoiceNumber).toBe('INV-202612-0002');
    expect(reissued.invoice.status).toBe('unpaid');
  });

  it('3. generateMonthlyInvoices menerbitkan ulang tagihan untuk pelanggan yang invoice sebelumnya void dengan sequence lanjut', async () => {
    const now = new Date('2026-12-01T00:00:00Z');
    store.invoices.push({
      id: 'inv-void-1',
      invoiceNumber: 'INV-202612-0001',
      customerId: 'cust-1',
      packageName: 'Home-15M',
      billingPeriod: '2026-12',
      amount: 165000,
      originalDueDate: '2026-12-12',
      dueDate: '2026-12-12',
      extensionDays: 0,
      extensionNote: null,
      status: 'void',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const bulk = await generateMonthlyInvoices('2026-12', 'admin1');
    expect(bulk.createdCount).toBe(2);
    expect(bulk.skippedCount).toBe(0);
    expect(bulk.createdInvoices.map((i) => i.invoiceNumber)).toEqual([
      'INV-202612-0002',
      'INV-202612-0003',
    ]);
  });

  it('4. getBillingSettings & updateBillingSettings memvalidasi input, mencatat audit log, dan me-reload scheduler', async () => {
    const initial = await getBillingSettings();
    expect(initial.id).toBe('default');
    expect(initial.autoGenerateEnabled).toBe(false);
    expect(initial.autoGenerateDay).toBe(1);
    expect(initial.autoIsolateEnabled).toBe(true);
    expect(initial.autoIsolateIntervalMinutes).toBe(15);

    await expect(updateBillingSettings({}, 'admin1')).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      updateBillingSettings({ autoGenerateDay: 29 }, 'admin1')
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      updateBillingSettings({ autoIsolateIntervalMinutes: 0 }, 'admin1')
    ).rejects.toMatchObject({ statusCode: 400 });

    vi.useFakeTimers();
    await startBillingScheduler();
    let status = await getBillingSchedulerStatus();
    expect(status.schedulerRunning).toBe(true);
    expect(status.autoIsolate.timerActive).toBe(true);
    expect(status.autoGenerate.timerActive).toBe(false);

    const updated = await updateBillingSettings(
      {
        autoGenerateEnabled: true,
        autoGenerateDay: 15,
        autoIsolateEnabled: false,
        autoIsolateIntervalMinutes: 30,
      },
      'admin1'
    );

    expect(updated.autoGenerateEnabled).toBe(true);
    expect(updated.autoGenerateDay).toBe(15);
    expect(updated.autoIsolateEnabled).toBe(false);
    expect(updated.autoIsolateIntervalMinutes).toBe(30);
    expect(updated.updatedBy).toBe('admin1');
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          action: 'update_billing_settings',
          actor: 'admin1',
        }),
      })
    );

    status = await getBillingSchedulerStatus();
    expect(status.autoIsolate.timerActive).toBe(false);
    expect(status.autoGenerate.timerActive).toBe(true);

    stopBillingScheduler();
    status = await getBillingSchedulerStatus();
    expect(status.schedulerRunning).toBe(false);
    expect(status.autoIsolate.timerActive).toBe(false);
    expect(status.autoGenerate.timerActive).toBe(false);
  });

  it('5. evaluateAndRunAutoGenerate mematuhi status aktif, tanggal WIB, dan idempoten per periode', async () => {
    const checkTime = new Date('2026-12-10T03:00:00Z'); // WIB: 2026-12-10 10:00

    // a) Nonaktif -> skip
    await getBillingSettings();
    const resDisabled = await evaluateAndRunAutoGenerate({ now: checkTime });
    expect(resDisabled.action).toBe('skipped');
    expect(resDisabled.reason).toBe('disabled');
    expect(store.invoices).toHaveLength(0);

    // b) Aktif tapi belum masuk tanggal (tgl 10 < tgl 15) -> skip
    await updateBillingSettings({ autoGenerateEnabled: true, autoGenerateDay: 15 }, 'admin1');
    const resBeforeDay = await evaluateAndRunAutoGenerate({ now: checkTime });
    expect(resBeforeDay.action).toBe('skipped');
    expect(resBeforeDay.reason).toBe('before_scheduled_day');
    expect(store.invoices).toHaveLength(0);

    // c) Aktif & masuk tanggal (tgl 10 >= tgl 10) -> generate + catat lastAutoGeneratedPeriod
    await updateBillingSettings({ autoGenerateDay: 10 }, 'admin1');
    const resGenerated = await evaluateAndRunAutoGenerate({ now: checkTime });
    expect(resGenerated.action).toBe('generated');
    expect(resGenerated.billingPeriod).toBe('2026-12');
    expect(resGenerated.result?.createdCount).toBe(2);
    expect(store.invoices).toHaveLength(2);
    expect((await getBillingSettings()).lastAutoGeneratedPeriod).toBe('2026-12');

    // d) Sudah dijalankan pada periode ini -> skip
    const resAlready = await evaluateAndRunAutoGenerate({ now: checkTime });
    expect(resAlready.action).toBe('skipped');
    expect(resAlready.reason).toBe('already_generated');
    expect(store.invoices).toHaveLength(2);
  });
});
