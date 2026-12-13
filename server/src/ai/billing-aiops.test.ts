import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionStatus, ActionType } from '../types/domain.js';

const UUID_CUST_1 = '11111111-1111-4111-8111-111111111111';
const UUID_CUST_2 = '22222222-2222-4222-8222-222222222222';
const UUID_PKG_1 = '33333333-3333-4333-8333-333333333333';
const UUID_INV_1 = '44444444-4444-4444-8444-444444444444';
const UUID_INV_2 = '55555555-5555-4555-8555-555555555555';
const UUID_SESS_1 = '66666666-6666-4666-8666-666666666666';

interface MockStoredAction {
  id: string;
  customerId: string;
  sessionId: string | null;
  actionType: ActionType;
  reason: string;
  payload: Record<string, unknown>;
  status: ActionStatus;
  decidedAt: Date | null;
  createdAt: Date;
}

const mockState = {
  customer: {
    id: UUID_CUST_1,
    fullName: 'Rina Marlina',
    phone: '081234560008',
    address: 'Jl. Cempaka Raya No. 33',
    packageId: UUID_PKG_1,
    pppoeUsername: 'rina.marlina@raihanex.net',
    ontSn: 'ZTEGC91B2008',
    billingStatus: 'isolated',
    billingDueDay: 10,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  pkg: {
    id: UUID_PKG_1,
    name: 'Home 30 Mbps',
    speedMbps: 30,
    price: 250_000,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  networkState: {
    id: '77777777-7777-4777-8777-777777777777',
    customerId: UUID_CUST_1,
    pppoeStatus: 'offline',
    opticalStatus: 'online',
    rxPowerDbm: '-20.40',
    ontRamUsagePct: 35,
    currentTrafficMbps: '0.00',
    uptimeSeconds: 0,
    scenarioTag: 'isolated',
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  },
  billingPackages: [
    {
      id: '88888888-8888-4888-8888-888888888888',
      name: 'Home 30 Mbps',
      mikrotikProfile: 'Home 30 Mbps',
      speedMbps: 30,
      monthlyPrice: 250_000,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
  ],
  invoices: [
    {
      id: UUID_INV_1,
      invoiceNumber: 'INV-202612-0001',
      customerId: UUID_CUST_1,
      packageName: 'Home 30 Mbps',
      billingPeriod: '2026-12',
      amount: 250_000,
      originalDueDate: '2026-12-10',
      dueDate: '2026-12-10',
      extensionDays: 0,
      extensionNote: null,
      status: 'overdue',
      paidAt: null,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-11T00:00:00Z'),
    },
    {
      id: UUID_INV_2,
      invoiceNumber: 'INV-202611-0001',
      customerId: UUID_CUST_1,
      packageName: 'Home 30 Mbps',
      billingPeriod: '2026-11',
      amount: 250_000,
      originalDueDate: '2026-11-10',
      dueDate: '2026-11-10',
      extensionDays: 0,
      extensionNote: null,
      status: 'paid',
      paidAt: new Date('2026-11-09T10:00:00Z'),
      createdAt: new Date('2026-11-01T00:00:00Z'),
      updatedAt: new Date('2026-11-09T10:00:00Z'),
    },
  ],
  payments: [
    {
      id: '99999999-9999-4999-8999-999999999999',
      invoiceId: UUID_INV_2,
      customerId: UUID_CUST_1,
      amount: 250_000,
      method: 'transfer',
      reference: 'TRF-1109',
      note: 'Lunas',
      recordedBy: 'admin',
      paidAt: new Date('2026-11-09T10:00:00Z'),
    },
  ],
  actionRequests: [] as MockStoredAction[],
  customerFound: true,
  invoiceLookupOverride: null as Record<string, unknown>[] | null,
};

const {
  mockDb,
  mockRecordAuditLog,
  mockSearchCustomersByQuery,
  mockListActiveAlerts,
  mockGetBillingSummary,
  mockListInvoices,
  mockManualRestoreCustomer,
  mockManualIsolateCustomer,
  mockExtendInvoiceDueDate,
  mockCreateSingleInvoice,
  mockMarkInvoicePaid,
} = vi.hoisted(() => ({
  mockDb: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
  mockRecordAuditLog: vi.fn(async () => ({ id: 'audit-1' })),
  mockSearchCustomersByQuery: vi.fn(),
  mockListActiveAlerts: vi.fn(),
  mockGetBillingSummary: vi.fn(),
  mockListInvoices: vi.fn(),
  mockManualRestoreCustomer: vi.fn(),
  mockManualIsolateCustomer: vi.fn(),
  mockExtendInvoiceDueDate: vi.fn(),
  mockCreateSingleInvoice: vi.fn(),
  mockMarkInvoicePaid: vi.fn(),
}));

vi.mock('../db/index.js', () => ({ db: mockDb }));
vi.mock('../services/audit.service.js', () => ({ recordAuditLog: mockRecordAuditLog }));
vi.mock('../services/customer.service.js', () => ({
  searchCustomersByQuery: mockSearchCustomersByQuery,
  listActiveAlerts: mockListActiveAlerts,
}));
vi.mock('../services/billing.service.js', () => ({
  getBillingSummary: mockGetBillingSummary,
  listInvoices: mockListInvoices,
  manualRestoreCustomer: mockManualRestoreCustomer,
  manualIsolateCustomer: mockManualIsolateCustomer,
  extendInvoiceDueDate: mockExtendInvoiceDueDate,
  createSingleInvoice: mockCreateSingleInvoice,
  markInvoicePaid: mockMarkInvoicePaid,
}));

import {
  aiActionRequests,
  billingPackages,
  customers,
  invoices,
  payments,
} from '../db/schema.js';
import { approveActionRequest } from '../services/action.service.js';
import { createNetopsTools } from './tools.js';

function createChainableResult(rows: unknown[]) {
  const chain: Record<string, unknown> = {
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => chain,
    then: (onFulfilled: (val: unknown[]) => unknown, onRejected?: (err: unknown) => unknown) =>
      Promise.resolve(rows).then(onFulfilled, onRejected),
  };
  return chain;
}

function setupMockDb() {
  let actionSeq = 1;

  mockDb.select.mockImplementation((fields?: Record<string, unknown>) => ({
    from: (table: unknown) => {
      if (table === customers) {
        if (!mockState.customerFound) {
          return createChainableResult([]);
        }
        if (fields && 'networkState' in fields) {
          return createChainableResult([
            {
              customer: mockState.customer,
              pkg: mockState.pkg,
              networkState: mockState.networkState,
            },
          ]);
        }
        if (fields && 'pkg' in fields) {
          return createChainableResult([
            {
              customer: mockState.customer,
              pkg: mockState.pkg,
            },
          ]);
        }
        return createChainableResult([mockState.customer]);
      }

      if (table === billingPackages) {
        return createChainableResult(mockState.billingPackages);
      }

      if (table === invoices) {
        if (mockState.invoiceLookupOverride !== null) {
          return createChainableResult(mockState.invoiceLookupOverride);
        }
        if (fields && 'customerId' in fields && 'amount' in fields && !('status' in fields)) {
          const openRows = mockState.invoices
            .filter((i) => i.status === 'unpaid' || i.status === 'overdue')
            .map((i) => ({ customerId: i.customerId, amount: i.amount }));
          return createChainableResult(openRows);
        }
        if (fields && 'amount' in fields && Object.keys(fields).length === 1) {
          const openRows = mockState.invoices
            .filter((i) => i.status === 'unpaid' || i.status === 'overdue')
            .map((i) => ({ amount: i.amount }));
          return createChainableResult(openRows);
        }
        if (fields && 'status' in fields && 'amount' in fields) {
          const openRows = mockState.invoices
            .filter((i) => i.status === 'unpaid' || i.status === 'overdue')
            .map((i) => ({ status: i.status, amount: i.amount }));
          return createChainableResult(openRows);
        }
        return createChainableResult(mockState.invoices);
      }

      if (table === payments) {
        return createChainableResult(mockState.payments);
      }

      if (table === aiActionRequests) {
        const last = mockState.actionRequests[mockState.actionRequests.length - 1];
        return createChainableResult(last ? [{ status: last.status }] : []);
      }

      return createChainableResult([]);
    },
  }));

  mockDb.insert.mockImplementation((table: unknown) => ({
    values: (val: Record<string, unknown>) => ({
      returning: async () => {
        if (table === aiActionRequests) {
          const created: MockStoredAction = {
            id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(actionSeq++).padStart(12, '0')}`,
            customerId: String(val.customerId),
            sessionId: (val.sessionId as string | null) ?? null,
            actionType: val.actionType as ActionType,
            reason: String(val.reason),
            payload: (val.payload as Record<string, unknown>) ?? {},
            status: (val.status as ActionStatus) ?? 'pending',
            decidedAt: null,
            createdAt: new Date(),
          };
          mockState.actionRequests.push(created);
          return [created];
        }
        return [val];
      },
    }),
  }));

  mockDb.update.mockImplementation((table: unknown) => ({
    set: (values: Partial<MockStoredAction>) => ({
      where: () => ({
        returning: async () => {
          if (table !== aiActionRequests || mockState.actionRequests.length === 0) {
            return [];
          }
          const target = mockState.actionRequests[mockState.actionRequests.length - 1];
          if (values.status === 'approved' && target.status !== 'pending') {
            return [];
          }
          Object.assign(target, values);
          return [{ ...target }];
        },
      }),
    }),
  }));
}

async function execTool<TInput, TResult>(
  toolObj: { execute?: (input: TInput, options: never) => Promise<TResult> | TResult },
  input: TInput
): Promise<TResult> {
  return toolObj.execute!(input, {} as never);
}

describe('AIOps Billing-Aware Copilot — Tools & HITL Execution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.customerFound = true;
    mockState.invoiceLookupOverride = null;
    mockState.customer.billingStatus = 'isolated';
    mockState.networkState.opticalStatus = 'online';
    mockState.networkState.rxPowerDbm = '-20.40';
    mockState.actionRequests = [];
    setupMockDb();
  });

  it('check_customer_status menyertakan billing_due_day dan ringkasan tagihan aktif via batch query', async () => {
    mockSearchCustomersByQuery.mockResolvedValueOnce([
      {
        ...mockState.customer,
        package: mockState.pkg,
        networkState: {
          ...mockState.networkState,
          rxPowerDbm: -20.4,
          currentTrafficMbps: 0,
        },
        alert: null,
      },
    ]);

    const tools = createNetopsTools(UUID_SESS_1);
    const res = (await execTool(tools.check_customer_status, { query: 'Rina' })) as {
      found: boolean;
      customers: Array<Record<string, unknown>>;
    };

    expect(res.found).toBe(true);
    expect(res.customers[0]).toMatchObject({
      customer_id: UUID_CUST_1,
      billing_due_day: 10,
      unpaid_invoice_count: 1,
      total_unpaid_amount: 250_000,
    });
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'tool_call', customerId: UUID_CUST_1 })
    );
  });

  it('check_customer_billing mengembalikan detail ringkasan tunggakan, invoice, dan payment serta mencatat audit log', async () => {
    const tools = createNetopsTools(UUID_SESS_1);
    const res = (await execTool(tools.check_customer_billing, {
      customer_id: UUID_CUST_1,
    })) as Record<string, unknown>;

    expect(res.found).toBe(true);
    expect(res.summary).toEqual({
      unpaid_count: 0,
      overdue_count: 1,
      open_invoice_count: 1,
      total_unpaid_amount: 250_000,
    });
    expect((res.invoices as unknown[]).length).toBe(2);
    expect((res.recent_payments as unknown[]).length).toBe(1);
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'tool_call',
        customerId: UUID_CUST_1,
        details: expect.objectContaining({ tool: 'check_customer_billing' }),
      })
    );
  });

  it('get_billing_overview mendelegasikan ke getBillingSummary + listInvoices dengan breakdown total eksplisit dan mencatat audit log', async () => {
    mockGetBillingSummary.mockResolvedValueOnce({
      period: '2026-12',
      totalInvoices: 3,
      totalBilledAmount: 650_000,
      totalPaidAmount: 250_000,
      totalOutstandingAmount: 400_000,
      paidCount: 1,
      unpaidCount: 1,
      overdueCount: 1,
      voidCount: 0,
      isolatedCustomersCount: 1,
      totalCustomersCount: 14,
    });
    mockState.invoiceLookupOverride = [
      { status: 'overdue', amount: 250_000 },
      { status: 'unpaid', amount: 150_000 },
    ];
    mockListInvoices.mockResolvedValueOnce([
      {
        ...mockState.invoices[0],
        amount: 250_000,
        customer: {
          id: UUID_CUST_1,
          fullName: 'Rina Marlina',
          pppoeUsername: 'rina.marlina@raihanex.net',
          phone: '081234560008',
          billingStatus: 'isolated',
          billingDueDay: 10,
        },
        payments: [],
      },
      {
        ...mockState.invoices[0],
        id: UUID_INV_2,
        invoiceNumber: 'INV-202612-0002',
        amount: 175_000,
        customer: {
          id: UUID_CUST_2,
          fullName: 'Hendra Wijaya',
          pppoeUsername: 'hendra.wijaya@raihanex.net',
          phone: '081234560007',
          billingStatus: 'isolated',
          billingDueDay: 10,
        },
        payments: [],
      },
    ]);

    const tools = createNetopsTools(UUID_SESS_1);
    const res = (await execTool(tools.get_billing_overview, {
      billing_period: '2026-12',
      status: 'overdue',
      limit: 1,
    })) as Record<string, unknown>;

    expect(mockGetBillingSummary).toHaveBeenCalledWith('2026-12');
    expect(mockListInvoices).toHaveBeenCalledWith({ period: '2026-12', status: 'overdue' });
    expect(res.total_matching_invoices).toBe(2);
    expect(res.filtered_invoice_count).toBe(2);
    expect(res.filtered_total_amount).toBe(425_000);
    expect(res.returned_count).toBe(1);
    expect(res.outstanding_breakdown).toEqual({
      unpaid_only_count: 1,
      unpaid_only_amount: 150_000,
      overdue_count: 1,
      overdue_amount: 250_000,
      total_outstanding_amount: 400_000,
    });
    expect((res.invoices as unknown[]).length).toBe(1);
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'tool_call',
        details: expect.objectContaining({
          tool: 'get_billing_overview',
          filteredTotalAmount: 425_000,
        }),
      })
    );
  });

  describe('propose_action guardrails & enrichment', () => {
    it('tetap memblokir reboot_ont saat pelanggan LOS atau redaman tinggi <= -27 dBm', async () => {
      mockState.networkState.opticalStatus = 'los';
      mockState.networkState.rxPowerDbm = '-40.00';

      const tools = createNetopsTools(UUID_SESS_1);
      const res = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'reboot_ont',
        reason: 'Coba reboot karena offline',
        payload: {},
      })) as { proposed: boolean; error?: string };

      expect(res.proposed).toBe(false);
      expect(res.error).toMatch(/keselamatan FTTH/i);
      expect(mockState.actionRequests).toHaveLength(0);
    });

    it('open_isolation menyematkan billing_warning saat masih ada tagihan belum lunas', async () => {
      const tools = createNetopsTools(UUID_SESS_1);
      const res = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'open_isolation',
        reason: 'Permintaan khusus admin buka isolir sementara',
        payload: { note: 'Janji bayar besok' },
      })) as { proposed: boolean; payload?: Record<string, unknown> };

      expect(res.proposed).toBe(true);
      expect(res.payload).toMatchObject({
        note: 'Janji bayar besok',
        has_unpaid_invoices: true,
        unpaid_invoice_count: 1,
        total_unpaid_amount: 250_000,
      });
      expect(String(res.payload?.billing_warning)).toContain('250.000');
    });

    it('isolate_customer menolak jika pelanggan sudah isolated', async () => {
      mockState.customer.billingStatus = 'isolated';

      const tools = createNetopsTools(UUID_SESS_1);
      const res = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'isolate_customer',
        reason: 'Isolir manual karena menunggak',
        payload: {},
      })) as { proposed: boolean; error?: string };

      expect(res.proposed).toBe(false);
      expect(res.error).toContain('isolated');
    });

    it('pay_invoice menolak invoice berstatus paid atau void dan menerima invoice overdue', async () => {
      const tools = createNetopsTools(UUID_SESS_1);

      mockState.invoiceLookupOverride = [mockState.invoices[1]]; // status 'paid'
      const rejected = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'pay_invoice',
        reason: 'Catat pembayaran',
        payload: { invoice_number: 'INV-202611-0001', method: 'transfer' },
      })) as { proposed: boolean; error?: string };

      expect(rejected.proposed).toBe(false);
      expect(rejected.error).toContain('paid');

      mockState.invoiceLookupOverride = [mockState.invoices[0]]; // status 'overdue'
      const accepted = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'pay_invoice',
        reason: 'Pelanggan transfer lunas',
        payload: { invoice_number: 'INV-202612-0001', method: 'transfer', reference: 'BCA-889' },
      })) as { proposed: boolean; payload?: Record<string, unknown> };

      expect(accepted.proposed).toBe(true);
      expect(accepted.payload).toMatchObject({
        invoice_id: UUID_INV_1,
        invoice_number: 'INV-202612-0001',
        billing_period: '2026-12',
        amount: 250_000,
        method: 'transfer',
        reference: 'BCA-889',
      });
    });

    it('extend_due_date menolak invoice milik pelanggan lain atau berstatus paid/void', async () => {
      const tools = createNetopsTools(UUID_SESS_1);

      mockState.invoiceLookupOverride = [{ ...mockState.invoices[0], customerId: UUID_CUST_2 }];
      const foreign = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'extend_due_date',
        reason: 'Perpanjang jatuh tempo',
        payload: { invoice_id: UUID_INV_1, extra_days: 5 },
      })) as { proposed: boolean; error?: string };
      expect(foreign.proposed).toBe(false);
      expect(foreign.error).toContain('bukan milik pelanggan');

      mockState.invoiceLookupOverride = [mockState.invoices[0]];
      const valid = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'extend_due_date',
        reason: 'Pelanggan minta perpanjangan 5 hari',
        payload: { invoice_number: 'INV-202612-0001', extra_days: 5, note: 'Janji tgl 15' },
      })) as { proposed: boolean; payload?: Record<string, unknown> };

      expect(valid.proposed).toBe(true);
      expect(valid.payload).toMatchObject({
        invoice_id: UUID_INV_1,
        invoice_number: 'INV-202612-0001',
        current_due_date: '2026-12-10',
        extra_days: 5,
        note: 'Janji tgl 15',
      });
    });

    it('create_single_invoice menolak jika sudah ada tagihan aktif di periode target dan menerima periode baru', async () => {
      const tools = createNetopsTools(UUID_SESS_1);

      mockState.invoiceLookupOverride = [{ status: 'overdue', invoiceNumber: 'INV-202612-0001' }];
      const duplicate = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'create_single_invoice',
        reason: 'Terbitkan tagihan Desember',
        payload: { billing_period: '2026-12' },
      })) as { proposed: boolean; error?: string };
      expect(duplicate.proposed).toBe(false);
      expect(duplicate.error).toContain('INV-202612-0001');

      mockState.invoiceLookupOverride = [];
      const created = (await execTool(tools.propose_action, {
        customer_id: UUID_CUST_1,
        action_type: 'create_single_invoice',
        reason: 'Terbitkan tagihan Januari 2027',
        payload: { billing_period: '2027-01', note: 'Tagihan awal tahun' },
      })) as { proposed: boolean; payload?: Record<string, unknown> };

      expect(created.proposed).toBe(true);
      expect(created.payload).toMatchObject({
        billing_period: '2027-01',
        resolved_amount: 250_000,
        resolved_due_date: '2027-01-10',
        package_name: 'Home 30 Mbps',
        note: 'Tagihan awal tahun',
      });
    });
  });

  describe('approveActionRequest delegasi eksekusi ke billing service', () => {
    it('mendelegasikan open_isolation ke manualRestoreCustomer tanpa memalsukan invoice', async () => {
      mockState.actionRequests.push({
        id: 'act-open',
        customerId: UUID_CUST_1,
        sessionId: UUID_SESS_1,
        actionType: 'open_isolation',
        reason: 'Buka isolir kebijakan khusus',
        payload: { note: 'Janji bayar besok', has_unpaid_invoices: true },
        status: 'pending',
        decidedAt: null,
        createdAt: new Date(),
      });
      mockManualRestoreCustomer.mockResolvedValueOnce({
        customerId: UUID_CUST_1,
        fullName: 'Rina Marlina',
        billingStatus: 'unpaid',
        restoredProfile: 'Home 30 Mbps',
        mode: 'SIMULATION',
        message: 'Isolir dibuka',
        executionResult: { success: true },
      });

      const res = await approveActionRequest('act-open', undefined, 'admin');

      expect(mockManualRestoreCustomer).toHaveBeenCalledWith(UUID_CUST_1, {
        reason: 'Janji bayar besok',
        actor: 'admin',
      });
      expect(res.actionRequest.status).toBe('executed');
      expect(res.executionResult).toMatchObject({
        type: 'billing_manual_restore',
        billingStatus: 'unpaid',
      });
    });

    it('mendelegasikan isolate_customer ke manualIsolateCustomer', async () => {
      mockState.actionRequests.push({
        id: 'act-iso',
        customerId: UUID_CUST_1,
        sessionId: UUID_SESS_1,
        actionType: 'isolate_customer',
        reason: 'Isolir manual',
        payload: { note: 'Tunggakan 2 bulan' },
        status: 'pending',
        decidedAt: null,
        createdAt: new Date(),
      });
      mockManualIsolateCustomer.mockResolvedValueOnce({
        customerId: UUID_CUST_1,
        fullName: 'Rina Marlina',
        billingStatus: 'isolated',
        mode: 'SIMULATION',
        message: 'Terisolir',
        executionResult: { success: true },
      });

      const res = await approveActionRequest('act-iso', undefined, 'admin');

      expect(mockManualIsolateCustomer).toHaveBeenCalledWith(UUID_CUST_1, {
        reason: 'Tunggakan 2 bulan',
        actor: 'admin',
      });
      expect(res.executionResult).toMatchObject({ type: 'billing_manual_isolate' });
    });

    it('mendelegasikan extend_due_date ke extendInvoiceDueDate', async () => {
      mockState.actionRequests.push({
        id: 'act-ext',
        customerId: UUID_CUST_1,
        sessionId: UUID_SESS_1,
        actionType: 'extend_due_date',
        reason: 'Perpanjang 7 hari',
        payload: { invoice_id: UUID_INV_1, extra_days: 7, note: 'Janji bayar' },
        status: 'pending',
        decidedAt: null,
        createdAt: new Date(),
      });
      mockExtendInvoiceDueDate.mockResolvedValueOnce({
        invoice: { id: UUID_INV_1, invoiceNumber: 'INV-202612-0001' },
        previousDueDate: '2026-12-10',
        newDueDate: '2026-12-17',
        addedDays: 7,
        autoRestored: true,
        customerBillingStatus: 'unpaid',
      });

      const res = await approveActionRequest('act-ext', undefined, 'admin');

      expect(mockExtendInvoiceDueDate).toHaveBeenCalledWith(UUID_INV_1, {
        extendDays: 7,
        note: 'Janji bayar',
        actor: 'admin',
      });
      expect(res.executionResult).toMatchObject({
        type: 'invoice_due_extended',
        newDueDate: '2026-12-17',
        autoRestored: true,
      });
    });

    it('mendelegasikan create_single_invoice ke createSingleInvoice', async () => {
      mockState.actionRequests.push({
        id: 'act-inv',
        customerId: UUID_CUST_1,
        sessionId: UUID_SESS_1,
        actionType: 'create_single_invoice',
        reason: 'Tagihan Januari',
        payload: { billing_period: '2027-01', amount: 250_000, due_date: '2027-01-10', note: 'Manual' },
        status: 'pending',
        decidedAt: null,
        createdAt: new Date(),
      });
      mockCreateSingleInvoice.mockResolvedValueOnce({
        invoice: {
          id: UUID_INV_2,
          invoiceNumber: 'INV-202701-0001',
          billingPeriod: '2027-01',
          amount: 250_000,
          dueDate: '2027-01-10',
        },
        customerBillingStatus: 'unpaid',
      });

      const res = await approveActionRequest('act-inv', undefined, 'admin');

      expect(mockCreateSingleInvoice).toHaveBeenCalledWith({
        customerId: UUID_CUST_1,
        billingPeriod: '2027-01',
        amount: 250_000,
        dueDate: '2027-01-10',
        note: 'Manual',
        actor: 'admin',
      });
      expect(res.executionResult).toMatchObject({
        type: 'single_invoice_created',
        invoiceNumber: 'INV-202701-0001',
      });
    });

    it('mendelegasikan pay_invoice ke markInvoicePaid', async () => {
      mockState.actionRequests.push({
        id: 'act-pay',
        customerId: UUID_CUST_1,
        sessionId: UUID_SESS_1,
        actionType: 'pay_invoice',
        reason: 'Pembayaran QRIS',
        payload: {
          invoice_id: UUID_INV_1,
          method: 'qris',
          amount: 250_000,
          reference: 'QRIS-99',
          note: 'Lunas via WA',
        },
        status: 'pending',
        decidedAt: null,
        createdAt: new Date(),
      });
      mockMarkInvoicePaid.mockResolvedValueOnce({
        invoice: { id: UUID_INV_1, invoiceNumber: 'INV-202612-0001' },
        payment: { id: 'pay-1', amount: 250_000, method: 'qris' },
        autoRestored: true,
        customerBillingStatus: 'paid',
      });

      const res = await approveActionRequest('act-pay', undefined, 'admin');

      expect(mockMarkInvoicePaid).toHaveBeenCalledWith(UUID_INV_1, {
        amount: 250_000,
        method: 'qris',
        reference: 'QRIS-99',
        note: 'Lunas via WA',
        actor: 'admin',
      });
      expect(res.executionResult).toMatchObject({
        type: 'invoice_paid',
        autoRestored: true,
        customerBillingStatus: 'paid',
      });
    });
  });
});
