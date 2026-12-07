import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionStatus, ActionType } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';

interface MockActionRow {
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

const mockCustomer = {
  id: 'cust-1',
  fullName: 'Budi Santoso',
  phone: '08123456789',
  address: 'Jl. Melati No. 1',
  packageId: 'pkg-1',
  pppoeUsername: 'budi@raihanex.net',
  ontSn: 'ZTEGC1234567',
  billingStatus: 'paid',
  createdAt: new Date(),
};

let storedAction: MockActionRow | null = null;

const { mockKickPppoe, mockRecordAuditLog, mockDb } = vi.hoisted(() => {
  const kickPppoe = vi.fn();
  const recordAuditLog = vi.fn(async () => ({ id: 'audit-1' }));

  const db = {
    update: vi.fn(),
    select: vi.fn(),
    insert: vi.fn(),
  };

  return {
    mockKickPppoe: kickPppoe,
    mockRecordAuditLog: recordAuditLog,
    mockDb: db,
  };
});

vi.mock('../db/index.js', () => ({
  db: mockDb,
}));

vi.mock('../adapters/network.adapter.js', () => ({
  getNetworkAdapter: () => ({
    kickPppoe: mockKickPppoe,
    rebootOnt: vi.fn(),
    openIsolation: vi.fn(),
    boostBandwidth: vi.fn(),
  }),
}));

vi.mock('./audit.service.js', () => ({
  recordAuditLog: mockRecordAuditLog,
}));

import { aiActionRequests, customers } from '../db/schema.js';
import { approveActionRequest, rejectActionRequest } from './action.service.js';

function setupMockDb() {
  mockDb.update.mockImplementation(() => ({
    set: (values: Partial<MockActionRow>) => ({
      where: () => ({
        returning: async () => {
          if (!storedAction) return [];

          // Atomic claim: transisi ke 'approved' atau 'rejected' hanya boleh dari 'pending'
          if (values.status === 'approved' || values.status === 'rejected') {
            if (storedAction.status !== 'pending') {
              return [];
            }
          }

          storedAction = {
            ...storedAction,
            ...values,
          };
          return [{ ...storedAction }];
        },
      }),
    }),
  }));

  mockDb.select.mockImplementation(() => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: async () => {
          if (table === aiActionRequests) {
            return storedAction ? [{ status: storedAction.status }] : [];
          }
          if (table === customers) {
            return [mockCustomer];
          }
          return [];
        },
      }),
    }),
  }));
}

describe('action.service atomic guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storedAction = {
      id: 'act-1',
      customerId: mockCustomer.id,
      sessionId: 'sess-1',
      actionType: 'kick_pppoe',
      reason: 'Sesi PPPoE stuck',
      payload: {},
      status: 'pending',
      decidedAt: null,
      createdAt: new Date(),
    };
    setupMockDb();
    mockKickPppoe.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ success: true, mode: 'SIMULATION', message: 'OK' }), 15);
        })
    );
  });

  it('menolak double-approve paralel dengan HTTP 409 tanpa memanggil adapter dua kali', async () => {
    const results = await Promise.allSettled([
      approveActionRequest('act-1', 'Approve 1'),
      approveActionRequest('act-1', 'Approve 2'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(mockKickPppoe).toHaveBeenCalledTimes(1);
    expect(storedAction?.status).toBe('executed');

    const err = rejected[0].reason;
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(409);
  });

  it('menolak approve kedua saat status bukan pending dengan 409 tanpa memanggil adapter', async () => {
    if (storedAction) {
      storedAction.status = 'executed';
    }

    await expect(approveActionRequest('act-1')).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(mockKickPppoe).not.toHaveBeenCalled();
  });

  it('mengubah status ke failed dan mencatat audit log kegagalan + actor jika adapter error', async () => {
    mockKickPppoe.mockRejectedValueOnce(new AppError('MikroTik timeout', 502));

    await expect(approveActionRequest('act-1', 'Coba reset', 'operator1')).rejects.toMatchObject({
      statusCode: 502,
    });

    expect(storedAction?.status).toBe('failed');
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'action_approved',
        details: expect.objectContaining({
          approvedBy: 'operator1',
          actor: 'operator1',
        }),
      })
    );
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'action_executed',
        details: expect.objectContaining({
          approvedBy: 'operator1',
          actor: 'operator1',
          event: 'failed',
          failed: true,
          error: 'MikroTik timeout',
        }),
      })
    );

    // Panggilan ulang tidak boleh mengeksekusi adapter lagi
    await expect(approveActionRequest('act-1')).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(mockKickPppoe).toHaveBeenCalledTimes(1);
  });

  it('menolak reject kedua/paralel saat status bukan pending dengan HTTP 409', async () => {
    const results = await Promise.allSettled([
      rejectActionRequest('act-1', 'Tolak 1'),
      rejectActionRequest('act-1', 'Tolak 2'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(storedAction?.status).toBe('rejected');
    expect(rejected[0].reason).toBeInstanceOf(AppError);
    expect((rejected[0].reason as AppError).statusCode).toBe(409);
  });

  it('melempar 404 jika actionId tidak ditemukan', async () => {
    storedAction = null;

    await expect(approveActionRequest('missing-id')).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(rejectActionRequest('missing-id')).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mockKickPppoe).not.toHaveBeenCalled();
  });
});
