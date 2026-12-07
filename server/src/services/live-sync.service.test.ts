import { describe, expect, it, vi } from 'vitest';

vi.mock('../db/index.js', () => ({
  db: {},
}));

vi.mock('../clients/genieacs.client.js', () => ({
  getDevices: vi.fn(),
  parseOntTelemetry: vi.fn(),
}));

vi.mock('../clients/mikrotik.client.js', () => ({
  getPppActive: vi.fn(),
  getPppSecrets: vi.fn(),
  getSimpleQueues: vi.fn(),
}));

vi.mock('./network-mode.service.js', () => ({
  getNetworkMode: vi.fn(() => 'SIMULATION'),
  recordSyncFailure: vi.fn(),
  recordSyncSuccess: vi.fn(),
}));

import { resolveSyncedBillingStatus } from './live-sync.service.js';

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
