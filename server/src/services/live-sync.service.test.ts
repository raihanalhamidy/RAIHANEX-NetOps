import { beforeEach, describe, expect, it, vi } from 'vitest';
import { customers, networkStates, packages } from '../db/schema.js';

const {
  mockDb,
  mockGetDevices,
  mockParseOntTelemetry,
  mockGetPppActive,
  mockGetPppSecrets,
  mockGetPppoeTrafficMap,
} = vi.hoisted(() => ({
  mockDb: {
    select: vi.fn(),
    insert: vi.fn(),
  },
  mockGetDevices: vi.fn(),
  mockParseOntTelemetry: vi.fn(),
  mockGetPppActive: vi.fn(),
  mockGetPppSecrets: vi.fn(),
  mockGetPppoeTrafficMap: vi.fn(),
}));

vi.mock('../db/index.js', () => ({
  db: mockDb,
}));

vi.mock('../clients/genieacs.client.js', () => ({
  getDevices: (...args: unknown[]) => mockGetDevices(...args),
  parseOntTelemetry: (...args: unknown[]) => mockParseOntTelemetry(...args),
}));

vi.mock('../clients/mikrotik.client.js', () => ({
  getPppActive: (...args: unknown[]) => mockGetPppActive(...args),
  getPppSecrets: (...args: unknown[]) => mockGetPppSecrets(...args),
  getPppoeTrafficMap: (...args: unknown[]) => mockGetPppoeTrafficMap(...args),
}));

vi.mock('./network-mode.service.js', () => ({
  getNetworkMode: vi.fn(() => 'SIMULATION'),
  recordSyncFailure: vi.fn(),
  recordSyncSuccess: vi.fn(),
}));

import {
  resolveSyncedBillingStatus,
  resolveSyncedTrafficMbps,
  runLiveSync,
} from './live-sync.service.js';

describe('resolveSyncedBillingStatus', () => {
  it('mempertahankan status unpaid ketika profil MikroTik bukan isolir', () => {
    expect(resolveSyncedBillingStatus('Paket-20M', 'unpaid')).toBe('unpaid');
    expect(resolveSyncedBillingStatus('Boost-50M', 'unpaid')).toBe('unpaid');
  });

  it('mengubah status menjadi isolated ketika profil MikroTik adalah isolir', () => {
    expect(resolveSyncedBillingStatus('isolir', 'paid')).toBe('isolated');
    expect(resolveSyncedBillingStatus('isolir', 'unpaid')).toBe('isolated');
    expect(resolveSyncedBillingStatus('isolir', null)).toBe('isolated');
  });

  it('mengubah status isolated kembali menjadi paid ketika profil normal', () => {
    expect(resolveSyncedBillingStatus('Paket-50M', 'isolated')).toBe('paid');
  });

  it('mengembalikan paid untuk pelanggan baru dengan profil normal', () => {
    expect(resolveSyncedBillingStatus('Paket-20M', undefined)).toBe('paid');
    expect(resolveSyncedBillingStatus('Paket-20M', null)).toBe('paid');
  });
});

describe('resolveSyncedTrafficMbps', () => {
  it('menggunakan trafik live saat pelanggan online dan polling trafik sukses', () => {
    expect(
      resolveSyncedTrafficMbps({
        isOnline: true,
        trafficPollSucceeded: true,
        liveTraffic: { rxMbps: 14.2, txMbps: 3.1, peakMbps: 14.2 },
        previousTrafficMbps: '5.00',
      })
    ).toBe(14.2);
  });

  it('mempertahankan nilai trafik sebelumnya bagi pelanggan online saat polling trafik gagal', () => {
    expect(
      resolveSyncedTrafficMbps({
        isOnline: true,
        trafficPollSucceeded: false,
        previousTrafficMbps: '18.75',
      })
    ).toBe(18.75);
  });

  it('selalu mengembalikan 0 bagi pelanggan offline meskipun polling trafik gagal', () => {
    expect(
      resolveSyncedTrafficMbps({
        isOnline: false,
        trafficPollSucceeded: false,
        previousTrafficMbps: '25.40',
      })
    ).toBe(0);
  });
});

describe('runLiveSync traffic fallback & batch upsert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function setupDbMocks() {
    const existingPackages = [
      { id: 'pkg-20', name: 'Paket 20 Mbps', speedMbps: 20, price: 200000, createdAt: new Date() },
    ];
    const existingCustomers = [
      {
        id: 'cust-online',
        fullName: 'Budi Online',
        phone: '081200000001',
        address: 'Jl. Mawar 1',
        packageId: 'pkg-20',
        pppoeUsername: 'budi@raihanex.net',
        ontSn: 'ZTEGC0000001',
        billingStatus: 'paid',
        createdAt: new Date(),
      },
      {
        id: 'cust-offline',
        fullName: 'Siti Offline',
        phone: '081200000002',
        address: 'Jl. Melati 2',
        packageId: 'pkg-20',
        pppoeUsername: 'siti@raihanex.net',
        ontSn: 'ZTEGC0000002',
        billingStatus: 'paid',
        createdAt: new Date(),
      },
    ];
    const existingNetworkStates = [
      {
        id: 'ns-1',
        customerId: 'cust-online',
        pppoeStatus: 'online',
        opticalStatus: 'online',
        rxPowerDbm: '-20.10',
        ontRamUsagePct: 40,
        currentTrafficMbps: '14.60',
        uptimeSeconds: 1200,
        scenarioTag: 'normal',
        updatedAt: new Date(),
      },
      {
        id: 'ns-2',
        customerId: 'cust-offline',
        pppoeStatus: 'online',
        opticalStatus: 'online',
        rxPowerDbm: '-21.00',
        ontRamUsagePct: 35,
        currentTrafficMbps: '9.80',
        uptimeSeconds: 600,
        scenarioTag: 'normal',
        updatedAt: new Date(),
      },
    ];

    mockDb.select.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === packages) {
          return {
            orderBy: () => Promise.resolve(existingPackages),
          };
        }
        if (table === customers) {
          return Promise.resolve(existingCustomers);
        }
        if (table === networkStates) {
          return Promise.resolve(existingNetworkStates);
        }
        return Promise.resolve([]);
      },
    }));

    const insertedNetworkStateBatches: Array<Array<Record<string, unknown>>> = [];
    const insertedCustomerBatches: Array<Array<Record<string, unknown>>> = [];

    mockDb.insert.mockImplementation((table: unknown) => ({
      values: (rows: Array<Record<string, unknown>>) => {
        if (table === customers) {
          insertedCustomerBatches.push(rows);
          return {
            onConflictDoUpdate: () => ({
              returning: () =>
                Promise.resolve(
                  rows.map((row) => ({
                    id:
                      row.pppoeUsername === 'budi@raihanex.net'
                        ? 'cust-online'
                        : 'cust-offline',
                    pppoeUsername: String(row.pppoeUsername),
                  }))
                ),
            }),
          };
        }

        if (table === networkStates) {
          insertedNetworkStateBatches.push(rows);
          return {
            onConflictDoUpdate: () => Promise.resolve(),
          };
        }

        return { onConflictDoUpdate: () => Promise.resolve() };
      },
    }));

    return { insertedCustomerBatches, insertedNetworkStateBatches };
  }

  it('mencatat warning dan mempertahankan trafik lama pelanggan online saat traffic poll gagal, sementara offline jadi 0', async () => {
    const { insertedCustomerBatches, insertedNetworkStateBatches } = setupDbMocks();

    mockGetPppSecrets.mockResolvedValue([
      { '.id': '*1', name: 'budi@raihanex.net', profile: 'Paket-20M' },
      { '.id': '*2', name: 'siti@raihanex.net', profile: 'Paket-20M' },
    ]);
    mockGetPppActive.mockResolvedValue([
      { '.id': '*A1', name: 'budi@raihanex.net', uptime: '1h20m' },
    ]);
    mockGetPppoeTrafficMap.mockRejectedValue(new Error('MikroTik REST timeout'));
    mockGetDevices.mockResolvedValue([]);

    const summary = await runLiveSync();

    expect(summary.warnings.length).toBe(1);
    expect(summary.warnings[0]).toContain('MikroTik REST timeout');

    // Batch upsert: masing-masing 1 batch query untuk customers dan network_states
    expect(insertedCustomerBatches).toHaveLength(1);
    expect(insertedCustomerBatches[0]).toHaveLength(2);
    expect(insertedNetworkStateBatches).toHaveLength(1);
    expect(insertedNetworkStateBatches[0]).toHaveLength(2);

    const onlineState = insertedNetworkStateBatches[0].find(
      (row) => row.customerId === 'cust-online'
    );
    const offlineState = insertedNetworkStateBatches[0].find(
      (row) => row.customerId === 'cust-offline'
    );

    expect(onlineState?.currentTrafficMbps).toBe('14.60');
    expect(offlineState?.currentTrafficMbps).toBe('0.00');
  });

  it('memperbarui trafik aktual pelanggan online saat polling trafik sukses tanpa warning', async () => {
    const { insertedNetworkStateBatches } = setupDbMocks();

    mockGetPppSecrets.mockResolvedValue([
      { '.id': '*1', name: 'budi@raihanex.net', profile: 'Paket-20M' },
      { '.id': '*2', name: 'siti@raihanex.net', profile: 'Paket-20M' },
    ]);
    mockGetPppActive.mockResolvedValue([
      { '.id': '*A1', name: 'budi@raihanex.net', uptime: '2h' },
    ]);
    mockGetPppoeTrafficMap.mockResolvedValue(
      new Map([['budi@raihanex.net', { rxMbps: 16.25, txMbps: 4.1, peakMbps: 16.25 }]])
    );
    mockGetDevices.mockResolvedValue([]);

    const summary = await runLiveSync();

    expect(summary.warnings).toEqual([]);
    const onlineState = insertedNetworkStateBatches[0].find(
      (row) => row.customerId === 'cust-online'
    );
    const offlineState = insertedNetworkStateBatches[0].find(
      (row) => row.customerId === 'cust-offline'
    );

    expect(onlineState?.currentTrafficMbps).toBe('16.25');
    expect(offlineState?.currentTrafficMbps).toBe('0.00');
  });
});
