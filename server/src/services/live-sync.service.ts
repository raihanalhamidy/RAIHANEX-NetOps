import { asc, eq } from 'drizzle-orm';
import {
  getDevices as getGenieacsDevices,
  parseOntTelemetry,
  type ParsedOntTelemetry,
} from '../clients/genieacs.client.js';
import {
  getPppActive,
  getPppSecrets,
  getSimpleQueues,
  type MikrotikPppActive,
  type MikrotikSimpleQueue,
} from '../clients/mikrotik.client.js';
import { db } from '../db/index.js';
import { customers, networkStates, packages, type PackageRow } from '../db/schema.js';
import type { BillingStatus, OpticalStatus, PppoeStatus, ScenarioTag } from '../types/domain.js';
import {
  getNetworkMode,
  recordSyncFailure,
  recordSyncSuccess,
  type LiveSyncSummary,
} from './network-mode.service.js';

interface ParsedSecretComment {
  name?: string;
  sn?: string;
  pkg?: string;
}

const SYNC_INTERVAL_MS = 30_000;
let syncInFlight: Promise<LiveSyncSummary> | null = null;
let syncTimer: NodeJS.Timeout | null = null;

export function parseSecretComment(comment?: string): ParsedSecretComment {
  if (!comment) return {};
  const result: ParsedSecretComment = {};
  const segments = comment.split(';');
  for (const rawSeg of segments) {
    const idx = rawSeg.indexOf('=');
    if (idx <= 0) continue;
    const key = rawSeg.slice(0, idx).trim().toLowerCase();
    const val = rawSeg.slice(idx + 1).trim();
    if (!val) continue;
    if (key === 'name') result.name = val;
    else if (key === 'sn') result.sn = val.toUpperCase();
    else if (key === 'pkg') result.pkg = val;
  }
  return result;
}

export function parseMikrotikUptime(uptime?: string): number {
  if (!uptime) return 0;
  let remaining = uptime.trim();
  if (!remaining) return 0;

  let total = 0;
  const tokenRegex = /(\d+)([wdhms])/gi;
  let match: RegExpExecArray | null;
  let matchedAnyToken = false;

  while ((match = tokenRegex.exec(remaining)) !== null) {
    matchedAnyToken = true;
    const val = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === 'w') total += val * 604800;
    else if (unit === 'd') total += val * 86400;
    else if (unit === 'h') total += val * 3600;
    else if (unit === 'm') total += val * 60;
    else if (unit === 's') total += val;
  }

  // RouterOS kadang memakai format HH:MM:SS atau 2d04:15:30
  const clockMatch = remaining.match(/(?:^|[wd])(\d{1,2}):(\d{2}):(\d{2})$/);
  if (clockMatch) {
    total +=
      Number(clockMatch[1]) * 3600 + Number(clockMatch[2]) * 60 + Number(clockMatch[3]);
    matchedAnyToken = true;
  }

  return matchedAnyToken ? total : 0;
}

function parseSimpleQueueMbps(queue?: MikrotikSimpleQueue): number {
  if (!queue?.rate) return 0;
  const parts = queue.rate.split('/').map((v) => Number(v.trim()));
  const maxBps = parts.reduce((acc, n) => (Number.isFinite(n) && n > acc ? n : acc), 0);
  if (maxBps <= 0) return 0;
  return Number((maxBps / 1_000_000).toFixed(2));
}

export function resolveSyncedBillingStatus(
  profileName: string,
  currentBillingStatus?: BillingStatus | null
): BillingStatus {
  if (profileName === 'isolir') {
    return 'isolated';
  }
  if (currentBillingStatus === 'unpaid') {
    return 'unpaid';
  }
  return 'paid';
}

function formatFallbackName(username: string): string {
  const localPart = username.split('@')[0] ?? username;
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function resolvePackage(
  allPackages: PackageRow[],
  metaPkg: string | undefined,
  secretProfile: string
): PackageRow | null {
  if (allPackages.length === 0) return null;

  const candidates = [metaPkg, secretProfile].filter(
    (v): v is string =>
      typeof v === 'string' && v.length > 0 && v !== 'isolir' && !v.startsWith('Boost-')
  );

  for (const name of candidates) {
    const exact = allPackages.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (exact) return exact;

    const speedMatch = name.match(/(\d+)\s*M/i);
    if (speedMatch) {
      const targetSpeed = Number(speedMatch[1]);
      const bySpeed = allPackages.find((p) => p.speedMbps === targetSpeed);
      if (bySpeed) return bySpeed;
    }
  }

  return allPackages[0];
}

function computeScenarioTag(params: {
  secretProfile: string;
  pppoeStatus: PppoeStatus;
  genieDevice: ParsedOntTelemetry | undefined;
  rxPowerDbm: number | null;
  ramUsagePct: number;
  trafficMbps: number;
  packageSpeedMbps: number;
}): ScenarioTag {
  if (params.secretProfile === 'isolir') {
    return 'isolated';
  }
  if (
    (params.pppoeStatus === 'offline' && !params.genieDevice) ||
    (params.rxPowerDbm !== null && params.rxPowerDbm <= -35)
  ) {
    return 'los';
  }
  if (params.rxPowerDbm !== null && params.rxPowerDbm <= -27) {
    return 'high_attenuation';
  }
  if (params.ramUsagePct >= 90) {
    return 'ont_hang';
  }
  if (params.pppoeStatus === 'offline') {
    return 'offline';
  }
  if (
    params.packageSpeedMbps > 0 &&
    params.trafficMbps >= params.packageSpeedMbps * 0.95
  ) {
    return 'bandwidth_full';
  }
  return 'normal';
}

async function performLiveSync(): Promise<LiveSyncSummary> {
  const [secrets, activeList, simpleQueues, genieDevicesRaw, allPackages, existingCustomers] =
    await Promise.all([
      getPppSecrets(),
      getPppActive(),
      getSimpleQueues().catch(() => [] as MikrotikSimpleQueue[]),
      getGenieacsDevices(),
      db.select().from(packages).orderBy(asc(packages.speedMbps)),
      db.select().from(customers),
    ]);

  if (allPackages.length === 0) {
    throw new Error('Tabel packages di Supabase kosong; minimal satu paket wajib tersedia.');
  }

  const activeByUser = new Map<string, MikrotikPppActive>();
  for (const session of activeList) {
    activeByUser.set(session.name, session);
  }

  const queueByUser = new Map<string, MikrotikSimpleQueue>();
  for (const queue of simpleQueues) {
    if (queue.name.startsWith('<pppoe-') && queue.name.endsWith('>')) {
      const uname = queue.name.slice(7, -1);
      queueByUser.set(uname, queue);
    }
  }

  const genieBySn = new Map<string, ParsedOntTelemetry>();
  const genieByUser = new Map<string, ParsedOntTelemetry>();
  for (const raw of genieDevicesRaw) {
    const parsed = parseOntTelemetry(raw);
    if (parsed.serialNumber) {
      genieBySn.set(parsed.serialNumber, parsed);
    }
    if (parsed.pppoeUsername) {
      genieByUser.set(parsed.pppoeUsername, parsed);
    }
  }

  const existingByUsername = new Map(existingCustomers.map((c) => [c.pppoeUsername, c]));

  let importedCount = 0;
  let updatedCount = 0;
  const warnings: string[] = [];
  const now = new Date();

  for (const secret of secrets) {
    const meta = parseSecretComment(secret.comment);
    const existing = existingByUsername.get(secret.name);
    const resolvedPkg = resolvePackage(allPackages, meta.pkg, secret.profile);

    if (!resolvedPkg) {
      warnings.push(`Paket untuk ${secret.name} tidak dapat dipetakan.`);
      continue;
    }

    const genieMatchByUser = genieByUser.get(secret.name);
    const resolvedSn =
      meta.sn ??
      genieMatchByUser?.serialNumber ??
      existing?.ontSn ??
      `MK-${secret.name.split('@')[0].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}`;

    const genieDevice = genieBySn.get(resolvedSn) ?? genieMatchByUser;
    const fullName = meta.name ?? existing?.fullName ?? formatFallbackName(secret.name);
    const currentBillingStatus: BillingStatus | null =
      existing?.billingStatus === 'unpaid'
        ? 'unpaid'
        : existing?.billingStatus === 'isolated'
          ? 'isolated'
          : existing?.billingStatus === 'paid'
            ? 'paid'
            : null;
    const billingStatus = resolveSyncedBillingStatus(secret.profile, currentBillingStatus);

    let customerId: string;

    if (existing) {
      const [updatedCustomer] = await db
        .update(customers)
        .set({
          fullName,
          packageId: resolvedPkg.id,
          ontSn: resolvedSn,
          billingStatus,
        })
        .where(eq(customers.id, existing.id))
        .returning({ id: customers.id });
      customerId = updatedCustomer.id;
      updatedCount += 1;
    } else {
      const [insertedCustomer] = await db
        .insert(customers)
        .values({
          fullName,
          phone: '081200000000',
          address: 'Lab FTTH RAIHANEX (Auto-Imported)',
          packageId: resolvedPkg.id,
          pppoeUsername: secret.name,
          ontSn: resolvedSn,
          billingStatus,
        })
        .onConflictDoUpdate({
          target: customers.pppoeUsername,
          set: {
            fullName,
            packageId: resolvedPkg.id,
            ontSn: resolvedSn,
            billingStatus,
          },
        })
        .returning({ id: customers.id });
      customerId = insertedCustomer.id;
      importedCount += 1;
    }

    const activeSession = activeByUser.get(secret.name);
    const pppoeStatus: PppoeStatus = activeSession ? 'online' : 'offline';
    const uptimeSeconds = activeSession ? parseMikrotikUptime(activeSession.uptime) : 0;
    const rxPowerDbm = genieDevice?.rxPowerDbm ?? null;
    const ontRamUsagePct = genieDevice ? genieDevice.ramUsagePct : 0;
    const trafficMbps = activeSession
      ? parseSimpleQueueMbps(queueByUser.get(secret.name))
      : 0;

    const isLos =
      (pppoeStatus === 'offline' && !genieDevice) ||
      (rxPowerDbm !== null && rxPowerDbm <= -35);
    const opticalStatus: OpticalStatus = isLos ? 'los' : 'online';

    const scenarioTag = computeScenarioTag({
      secretProfile: secret.profile,
      pppoeStatus,
      genieDevice,
      rxPowerDbm,
      ramUsagePct: ontRamUsagePct,
      trafficMbps,
      packageSpeedMbps: resolvedPkg.speedMbps,
    });

    await db
      .insert(networkStates)
      .values({
        customerId,
        pppoeStatus,
        opticalStatus,
        rxPowerDbm: rxPowerDbm !== null ? rxPowerDbm.toFixed(2) : null,
        ontRamUsagePct,
        currentTrafficMbps: trafficMbps.toFixed(2),
        uptimeSeconds,
        scenarioTag,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: networkStates.customerId,
        set: {
          pppoeStatus,
          opticalStatus,
          rxPowerDbm: rxPowerDbm !== null ? rxPowerDbm.toFixed(2) : null,
          ontRamUsagePct,
          currentTrafficMbps: trafficMbps.toFixed(2),
          uptimeSeconds,
          scenarioTag,
          updatedAt: now,
        },
      });
  }

  return {
    syncedAt: now.toISOString(),
    importedCount,
    updatedCount,
    totalCustomers: secrets.length,
    activePppoeCount: activeList.length,
    genieacsOntCount: genieDevicesRaw.length,
    warnings,
  };
}

export async function runLiveSync(): Promise<LiveSyncSummary> {
  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    try {
      const summary = await performLiveSync();
      recordSyncSuccess(summary);
      return summary;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sinkronisasi LIVE gagal.';
      recordSyncFailure(message);
      throw error;
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

export function startLiveSyncScheduler(): void {
  if (syncTimer) return;

  if (getNetworkMode() === 'LIVE') {
    void runLiveSync().catch((err) => {
      console.warn('[LiveSync] Sinkronisasi awal gagal:', err instanceof Error ? err.message : err);
    });
  }

  syncTimer = setInterval(() => {
    if (getNetworkMode() !== 'LIVE') return;
    void runLiveSync().catch((err) => {
      console.warn('[LiveSync] Sinkronisasi periodik gagal:', err instanceof Error ? err.message : err);
    });
  }, SYNC_INTERVAL_MS);
}
