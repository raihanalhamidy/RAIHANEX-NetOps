import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { customers, networkStates, packages } from '../db/schema.js';
import { AppError } from '../utils/apiResponse.js';
import { env } from '../utils/env.js';

export interface NetworkActionResult {
  success: boolean;
  mode: 'SIMULATION' | 'LIVE';
  message: string;
  details: Record<string, unknown>;
}

export interface INetworkAdapter {
  kickPppoe(customerId: string): Promise<NetworkActionResult>;
  rebootOnt(customerId: string): Promise<NetworkActionResult>;
  openIsolation(customerId: string): Promise<NetworkActionResult>;
  boostBandwidth(
    customerId: string,
    boostMbps?: number,
    durationMinutes?: number
  ): Promise<NetworkActionResult>;
}

async function getCustomerContextOrThrow(customerId: string) {
  const rows = await db
    .select({
      customer: customers,
      networkState: networkStates,
      pkg: packages,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
    .where(eq(customers.id, customerId))
    .limit(1);

  if (rows.length === 0) {
    throw new AppError('Pelanggan atau state jaringan tidak ditemukan.', 404);
  }

  return rows[0];
}

export class SimulationNetworkAdapter implements INetworkAdapter {
  async kickPppoe(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();
    const baselineTraffic =
      Number(ctx.networkState.currentTrafficMbps) > 0
        ? ctx.networkState.currentTrafficMbps
        : (ctx.pkg.speedMbps * 0.35).toFixed(2);

    const [updated] = await db
      .update(networkStates)
      .set({
        pppoeStatus: 'online',
        uptimeSeconds: 5,
        currentTrafficMbps: baselineTraffic,
        scenarioTag: 'normal',
        updatedAt: now,
      })
      .where(eq(networkStates.customerId, customerId))
      .returning();

    return {
      success: true,
      mode: 'SIMULATION',
      message: `Sesi PPPoE ${ctx.customer.pppoeUsername} berhasil di-reset dan tersambung kembali.`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        previousPppoeStatus: ctx.networkState.pppoeStatus,
        newPppoeStatus: updated.pppoeStatus,
        uptimeSeconds: updated.uptimeSeconds,
        scenarioTag: updated.scenarioTag,
      },
    };
  }

  async rebootOnt(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();
    const normalizedTraffic = (ctx.pkg.speedMbps * 0.4).toFixed(2);

    const [updated] = await db
      .update(networkStates)
      .set({
        pppoeStatus: 'online',
        opticalStatus: 'online',
        ontRamUsagePct: 32,
        uptimeSeconds: 8,
        currentTrafficMbps: normalizedTraffic,
        scenarioTag: 'normal',
        updatedAt: now,
      })
      .where(eq(networkStates.customerId, customerId))
      .returning();

    return {
      success: true,
      mode: 'SIMULATION',
      message: `ONT ${ctx.customer.ontSn} berhasil di-reboot. Penggunaan RAM kembali normal ke ${updated.ontRamUsagePct}%.`,
      details: {
        ontSn: ctx.customer.ontSn,
        previousRamPct: ctx.networkState.ontRamUsagePct,
        newRamPct: updated.ontRamUsagePct,
        uptimeSeconds: updated.uptimeSeconds,
        scenarioTag: updated.scenarioTag,
      },
    };
  }

  async openIsolation(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();
    const restoredTraffic =
      Number(ctx.networkState.currentTrafficMbps) > 0.5
        ? ctx.networkState.currentTrafficMbps
        : (ctx.pkg.speedMbps * 0.4).toFixed(2);

    const result = await db.transaction(async (tx) => {
      const [updatedCustomer] = await tx
        .update(customers)
        .set({ billingStatus: 'paid' })
        .where(eq(customers.id, customerId))
        .returning();

      const [updatedState] = await tx
        .update(networkStates)
        .set({
          pppoeStatus: 'online',
          opticalStatus: 'online',
          uptimeSeconds: ctx.networkState.uptimeSeconds > 0 ? ctx.networkState.uptimeSeconds : 10,
          currentTrafficMbps: restoredTraffic,
          scenarioTag: 'normal',
          updatedAt: now,
        })
        .where(eq(networkStates.customerId, customerId))
        .returning();

      return { updatedCustomer, updatedState };
    });

    return {
      success: true,
      mode: 'SIMULATION',
      message: `Isolir pelanggan ${ctx.customer.fullName} berhasil dibuka. Layanan PPPoE kembali aktif.`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        previousBillingStatus: ctx.customer.billingStatus,
        newBillingStatus: result.updatedCustomer.billingStatus,
        newPppoeStatus: result.updatedState.pppoeStatus,
        scenarioTag: result.updatedState.scenarioTag,
      },
    };
  }

  async boostBandwidth(
    customerId: string,
    boostMbps?: number,
    durationMinutes = 60
  ): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();
    const effectiveBoostMbps = boostMbps ?? ctx.pkg.speedMbps * 2;
    const normalizedTraffic = (ctx.pkg.speedMbps * 0.55).toFixed(2);

    const [updated] = await db
      .update(networkStates)
      .set({
        currentTrafficMbps: normalizedTraffic,
        ontRamUsagePct: Math.min(ctx.networkState.ontRamUsagePct, 48),
        scenarioTag: 'normal',
        updatedAt: now,
      })
      .where(eq(networkStates.customerId, customerId))
      .returning();

    return {
      success: true,
      mode: 'SIMULATION',
      message: `Temporary boost bandwidth hingga ${effectiveBoostMbps} Mbps selama ${durationMinutes} menit diterapkan untuk ${ctx.customer.fullName}.`,
      details: {
        packageName: ctx.pkg.name,
        baseSpeedMbps: ctx.pkg.speedMbps,
        temporaryBoostMbps: effectiveBoostMbps,
        durationMinutes,
        previousTrafficMbps: Number(ctx.networkState.currentTrafficMbps),
        normalizedTrafficMbps: Number(updated.currentTrafficMbps),
        scenarioTag: updated.scenarioTag,
      },
    };
  }
}

export class LiveNetworkAdapter implements INetworkAdapter {
  private throwNotConfigured(): never {
    throw new AppError(
      'Mode LIVE belum dihubungkan ke perangkat MikroTik/OLT. Silakan atur NETWORK_MODE=SIMULATION atau lengkapi integrasi API perangkat.',
      501
    );
  }

  async kickPppoe(): Promise<NetworkActionResult> {
    this.throwNotConfigured();
  }

  async rebootOnt(): Promise<NetworkActionResult> {
    this.throwNotConfigured();
  }

  async openIsolation(): Promise<NetworkActionResult> {
    this.throwNotConfigured();
  }

  async boostBandwidth(): Promise<NetworkActionResult> {
    this.throwNotConfigured();
  }
}

export function getNetworkAdapter(): INetworkAdapter {
  if (env.NETWORK_MODE === 'LIVE') {
    return new LiveNetworkAdapter();
  }
  return new SimulationNetworkAdapter();
}
