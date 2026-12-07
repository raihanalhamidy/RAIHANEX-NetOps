import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPppoeTrafficMap, parseRouterOsRateToMbps } from './mikrotik.client.js';

describe('parseRouterOsRateToMbps', () => {
  it('mengonversi angka bps biasa menjadi Mbps', () => {
    expect(parseRouterOsRateToMbps(15_000_000)).toBe(15);
    expect(parseRouterOsRateToMbps(250_000)).toBe(0.25);
    expect(parseRouterOsRateToMbps(0)).toBe(0);
    expect(parseRouterOsRateToMbps(-5_000_000)).toBe(0);
    expect(parseRouterOsRateToMbps(Number.NaN)).toBe(0);
    expect(parseRouterOsRateToMbps(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('mengonversi string angka dan string bersuffix unit RouterOS secara akurat', () => {
    expect(parseRouterOsRateToMbps('15000000')).toBe(15);
    expect(parseRouterOsRateToMbps('15000000bps')).toBe(15);
    expect(parseRouterOsRateToMbps('500kbps')).toBe(0.5);
    expect(parseRouterOsRateToMbps('500k')).toBe(0.5);
    expect(parseRouterOsRateToMbps('12.5Mbps')).toBe(12.5);
    expect(parseRouterOsRateToMbps('12.5M')).toBe(12.5);
    expect(parseRouterOsRateToMbps('12.5 Mbps')).toBe(12.5);
    expect(parseRouterOsRateToMbps('1Gbps')).toBe(1000);
  });

  it('mengembalikan 0 dan tidak pernah NaN untuk undefined atau string tidak valid', () => {
    const invalidInputs: Array<string | number | undefined> = [
      undefined,
      '',
      '   ',
      'invalid',
      '12.3.4Mbps',
      '-10Mbps',
      '100xyz',
      'NaN',
    ];

    for (const input of invalidInputs) {
      const result = parseRouterOsRateToMbps(input);
      expect(result).toBe(0);
      expect(Number.isNaN(result)).toBe(false);
    }
  });
});

describe('getPppoeTrafficMap', () => {
  const originalEnv = {
    MIKROTIK_HOST: process.env.MIKROTIK_HOST,
    MIKROTIK_USER: process.env.MIKROTIK_USER,
    MIKROTIK_PASS: process.env.MIKROTIK_PASS,
  };

  beforeEach(() => {
    process.env.MIKROTIK_HOST = 'http://192.168.33.10';
    process.env.MIKROTIK_USER = 'admin';
    process.env.MIKROTIK_PASS = 'secret';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.MIKROTIK_HOST = originalEnv.MIKROTIK_HOST;
    process.env.MIKROTIK_USER = originalEnv.MIKROTIK_USER;
    process.env.MIKROTIK_PASS = originalEnv.MIKROTIK_PASS;
  });

  it('membaca interface pppoe-in aktif lalu memetakan rx/tx/peak Mbps per username', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            { name: '<pppoe-budi@raihanex.net>' },
            { name: '<pppoe-siti@raihanex.net>' },
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              name: '<pppoe-budi@raihanex.net>',
              'rx-bits-per-second': '15000000',
              'tx-bits-per-second': '4500000',
            },
            {
              name: '<pppoe-siti@raihanex.net>',
              'rx-bits-per-second': '500kbps',
              'tx-bits-per-second': '12.5Mbps',
            },
          ]),
          { status: 200 }
        )
      );

    const map = await getPppoeTrafficMap();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://192.168.33.10/rest/interface?type=pppoe-in&running=true&.proplist=name'
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      'http://192.168.33.10/rest/interface/monitor-traffic'
    );
    expect(fetchMock.mock.calls[1][1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[1][1]?.body).toBe(
      JSON.stringify({
        interface: '<pppoe-budi@raihanex.net>,<pppoe-siti@raihanex.net>',
        once: '',
      })
    );

    expect(map.get('budi@raihanex.net')).toEqual({
      rxMbps: 15,
      txMbps: 4.5,
      peakMbps: 15,
    });
    expect(map.get('siti@raihanex.net')).toEqual({
      rxMbps: 0.5,
      txMbps: 12.5,
      peakMbps: 12.5,
    });
  });

  it('mengembalikan Map kosong tanpa memanggil monitor-traffic jika tidak ada interface aktif', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

    const map = await getPppoeTrafficMap();

    expect(map.size).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
