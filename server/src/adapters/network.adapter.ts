import { eq } from 'drizzle-orm';
import {
  findDeviceBySn,
  parseOntTelemetry,
  rebootDevice,
} from '../clients/genieacs.client.js';
import {
  boostCustomerBandwidth,
  getPppSecrets,
  kickPppActive,
  setPppSecretProfile,
} from '../clients/mikrotik.client.js';
import { db } from '../db/index.js';
import { customers, networkStates, packages } from '../db/schema.js';
import { parseSecretComment, runLiveSync } from '../services/live-sync.service.js';
import { getNetworkMode } from '../services/network-mode.service.js';
import { AppError } from '../utils/apiResponse.js';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface NetworkActionResult {
  success: boolean;
  mode: 'SIMULATION' | 'LIVE';
  message: string;
  details: Record<string, unknown>;
}

export interface OpenIsolationOptions {
  targetBillingStatus?: 'paid' | 'unpaid';
  targetProfile?: string;
}

export interface INetworkAdapter {
  kickPppoe(customerId: string): Promise<NetworkActionResult>;
  rebootOnt(customerId: string): Promise<NetworkActionResult>;
  openIsolation(customerId: string, options?: OpenIsolationOptions): Promise<NetworkActionResult>;
  isolateCustomer(customerId: string): Promise<NetworkActionResult>;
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

  async openIsolation(
    customerId: string,
    options?: OpenIsolationOptions
  ): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();
    const targetBillingStatus = options?.targetBillingStatus ?? 'paid';
    const restoredTraffic =
      Number(ctx.networkState.currentTrafficMbps) > 0.5
        ? ctx.networkState.currentTrafficMbps
        : (ctx.pkg.speedMbps * 0.4).toFixed(2);

    const result = await db.transaction(async (tx) => {
      const [updatedCustomer] = await tx
        .update(customers)
        .set({ billingStatus: targetBillingStatus })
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

  async isolateCustomer(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const now = new Date();

    const result = await db.transaction(async (tx) => {
      const [updatedCustomer] = await tx
        .update(customers)
        .set({ billingStatus: 'isolated' })
        .where(eq(customers.id, customerId))
        .returning();

      const [updatedState] = await tx
        .update(networkStates)
        .set({
          pppoeStatus: 'offline',
          uptimeSeconds: 0,
          currentTrafficMbps: '0.00',
          scenarioTag: 'isolated',
          updatedAt: now,
        })
        .where(eq(networkStates.customerId, customerId))
        .returning();

      return { updatedCustomer, updatedState };
    });

    return {
      success: true,
      mode: 'SIMULATION',
      message: `Pelanggan ${ctx.customer.fullName} berhasil diisolir. Layanan PPPoE dinonaktifkan sementara.`,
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
  async kickPppoe(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const kickResult = await kickPppActive(ctx.customer.pppoeUsername);

    await delay(2000);
    const syncSummary = await runLiveSync();

    return {
      success: true,
      mode: 'LIVE',
      message:
        kickResult.kickedCount > 0
          ? `Sesi PPPoE ${ctx.customer.pppoeUsername} berhasil diputus di MikroTik (${kickResult.kickedCount} sesi) dan disinkronkan ulang.`
          : `Tidak ada sesi aktif untuk ${ctx.customer.pppoeUsername} di MikroTik; status pelanggan telah disinkronkan ulang.`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        kickedCount: kickResult.kickedCount,
        kickedSessions: kickResult.sessions,
        syncedAt: syncSummary.syncedAt,
      },
    };
  }

  async rebootOnt(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const device = await findDeviceBySn(ctx.customer.ontSn);

    if (!device) {
      throw new AppError(
        `Perangkat ONT dengan SN ${ctx.customer.ontSn} tidak ditemukan di GenieACS.`,
        404
      );
    }

    const beforeTelemetry = parseOntTelemetry(device);
    const taskResult = await rebootDevice(device._id);

    // Beri jeda agar ONT menyelesaikan reboot & mengirim 1 BOOT Inform ke GenieACS
    await delay(2500);
    const syncSummary = await runLiveSync();
    const updatedCtx = await getCustomerContextOrThrow(customerId);

    return {
      success: true,
      mode: 'LIVE',
      message: `Task reboot CWMP dikirim ke ONT ${ctx.customer.ontSn} (${device._id}). RAM kini ${updatedCtx.networkState.ontRamUsagePct}%.`,
      details: {
        deviceId: device._id,
        ontSn: ctx.customer.ontSn,
        previousRamPct: beforeTelemetry.ramUsagePct,
        newRamPct: updatedCtx.networkState.ontRamUsagePct,
        newScenarioTag: updatedCtx.networkState.scenarioTag,
        genieacsTask: taskResult,
        syncedAt: syncSummary.syncedAt,
      },
    };
  }

  async openIsolation(
    customerId: string,
    options?: OpenIsolationOptions
  ): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const secrets = await getPppSecrets();
    const matchingSecret = secrets.find((s) => s.name === ctx.customer.pppoeUsername);
    const commentMeta = parseSecretComment(matchingSecret?.comment);

    const targetProfile = options?.targetProfile?.trim() || commentMeta.pkg || ctx.pkg.name;
    const targetBillingStatus = options?.targetBillingStatus ?? 'paid';

    await setPppSecretProfile(ctx.customer.pppoeUsername, targetProfile);
    const kickResult = await kickPppActive(ctx.customer.pppoeUsername);

    await db
      .update(customers)
      .set({ billingStatus: targetBillingStatus })
      .where(eq(customers.id, customerId));

    await delay(2000);
    const syncSummary = await runLiveSync();

    return {
      success: true,
      mode: 'LIVE',
      message: `Isolir ${ctx.customer.fullName} dibuka di MikroTik (profile diubah ke ${targetProfile}).`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        previousProfile: matchingSecret?.profile ?? 'isolir',
        restoredProfile: targetProfile,
        newBillingStatus: targetBillingStatus,
        kickedActiveSessions: kickResult.kickedCount,
        syncedAt: syncSummary.syncedAt,
      },
    };
  }

  async isolateCustomer(customerId: string): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const secrets = await getPppSecrets();
    const matchingSecret = secrets.find((s) => s.name === ctx.customer.pppoeUsername);

    await setPppSecretProfile(ctx.customer.pppoeUsername, 'isolir');
    const kickResult = await kickPppActive(ctx.customer.pppoeUsername);

    await db
      .update(customers)
      .set({ billingStatus: 'isolated' })
      .where(eq(customers.id, customerId));

    await delay(2000);
    const syncSummary = await runLiveSync();

    return {
      success: true,
      mode: 'LIVE',
      message: `Pelanggan ${ctx.customer.fullName} berhasil diisolir di MikroTik (profile diubah ke isolir).`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        previousProfile: matchingSecret?.profile ?? ctx.pkg.name,
        appliedProfile: 'isolir',
        newBillingStatus: 'isolated',
        kickedActiveSessions: kickResult.kickedCount,
        syncedAt: syncSummary.syncedAt,
      },
    };
  }

  async boostBandwidth(
    customerId: string,
    boostMbps?: number,
    durationMinutes = 60
  ): Promise<NetworkActionResult> {
    const ctx = await getCustomerContextOrThrow(customerId);
    const effectiveBoostMbps = boostMbps ?? ctx.pkg.speedMbps * 2;
    const boostResult = await boostCustomerBandwidth(
      ctx.customer.pppoeUsername,
      effectiveBoostMbps
    );

    await delay(2000);
    const syncSummary = await runLiveSync();

    return {
      success: true,
      mode: 'LIVE',
      message: `Boost bandwidth ${effectiveBoostMbps} Mbps (${boostResult.profileName}) diterapkan di MikroTik untuk ${ctx.customer.fullName}.`,
      details: {
        pppoeUsername: ctx.customer.pppoeUsername,
        basePackage: ctx.pkg.name,
        boostProfile: boostResult.profileName,
        rateLimit: boostResult.rateLimit,
        durationMinutes,
        kickedActiveSessions: boostResult.kickedActiveCount,
        syncedAt: syncSummary.syncedAt,
      },
    };
  }
}

export function getNetworkAdapter(): INetworkAdapter {
  if (getNetworkMode() === 'LIVE') {
    return new LiveNetworkAdapter();
  }
  return new SimulationNetworkAdapter();
}
