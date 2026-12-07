import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aiActionRequests,
  aiAuditLogs,
  customers,
  networkStates,
  packages,
  tickets,
} from '../db/schema.js';

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    select: vi.fn(),
  },
}));

vi.mock('../db/index.js', () => ({
  db: mockDb,
}));

import { getCustomerDetail, listCustomersWithState } from './customer.service.js';

describe('customer.service billingDueDay exposure', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const sampleCustomer = {
    id: 'cust-1',
    fullName: 'Budi Santoso',
    phone: '081200000001',
    address: 'Jl. Melati No. 1',
    packageId: 'pkg-15',
    pppoeUsername: 'budi@raihanex.net',
    ontSn: 'HWTC00000001',
    billingStatus: 'paid',
    billingDueDay: 17,
    createdAt: now,
  };
  const samplePackage = {
    id: 'pkg-15',
    name: 'Home-15M',
    speedMbps: 15,
    price: 150000,
    createdAt: now,
  };
  const sampleNetworkState = {
    id: 'ns-1',
    customerId: 'cust-1',
    pppoeStatus: 'online',
    opticalStatus: 'online',
    rxPowerDbm: '-19.50',
    ontRamUsagePct: 35,
    currentTrafficMbps: '5.25',
    uptimeSeconds: 3600,
    scenarioTag: 'normal',
    updatedAt: now,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockDb.select.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === customers) {
          return {
            innerJoin: () => ({
              innerJoin: () => ({
                orderBy: async () => [
                  {
                    customer: sampleCustomer,
                    package: samplePackage,
                    networkState: sampleNetworkState,
                  },
                ],
                where: () => ({
                  limit: async () => [
                    {
                      customer: sampleCustomer,
                      package: samplePackage,
                      networkState: sampleNetworkState,
                    },
                  ],
                }),
              }),
            }),
          };
        }

        if (table === tickets || table === aiActionRequests || table === aiAuditLogs) {
          return {
            where: () => ({
              orderBy: () => ({
                limit: async () => [],
              }),
            }),
          };
        }

        return {
          where: () => ({
            orderBy: () => ({
              limit: async () => [],
            }),
          }),
        };
      },
    }));
  });

  it('mengembalikan billingDueDay pada listCustomersWithState (GET /api/customers)', async () => {
    const result = await listCustomersWithState();

    expect(result).toHaveLength(1);
    expect(result[0].billingDueDay).toBe(17);
  });

  it('mengembalikan billingDueDay pada getCustomerDetail (GET /api/customers/:id)', async () => {
    const detail = await getCustomerDetail('cust-1');

    expect(detail.billingDueDay).toBe(17);
    expect(detail.id).toBe('cust-1');
  });
});
