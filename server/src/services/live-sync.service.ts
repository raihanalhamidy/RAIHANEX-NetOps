import { asc, sql } from 'drizzle-orm';
import {
  getDevices as getGenieacsDevices,
  parseOntTelemetry,
  type ParsedOntTelemetry,
} from '../clients/genieacs.client.js';
import {
  getPppActive,
  getPppSecrets,
  getPppoeTrafficMap,
  type MikrotikPppActive,
  type MikrotikPppoeTraffic,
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
const UPSERT_BATCH_SIZE = 200;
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

export function resolveSyncedTrafficMbps(params: {
  isOnline: boolean;
  trafficPollSucceeded: boolean;
  liveTraffic?: MikrotikPppoeTraffic;
  previousTrafficMbps?: string | number | null;
}): number {
  if (!params.isOnline) {
    return 0;
  }

  if (params.trafficPollSucceeded) {
    const peak = params.liveTraffic?.peakMbps;
    return typeof peak === 'number' && Number.isFinite(peak) && peak > 0
      ? Number(peak.toFixed(2))
      : 0;
  }

  const previous =
    typeof params.previousTrafficMbps === 'number'
      ? params.previousTrafficMbps
      : typeof params.previousTrafficMbps === 'string'
        ? Number(params.previousTrafficMbps)
        : 0;

  return Number.isFinite(previous) && previous > 0 ? Number(previous.toFixed(2)) : 0;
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

interface PreparedSyncRecord {
  pppoeUsername: string;
  customerValues: {
    fullName: string;
    phone: string;
    address: string;
    packageId: string;
    pppoeUsername: string;
    ontSn: string;
    billingStatus: BillingStatus;
  };
  networkStatePayload: {
    pppoeStatus: PppoeStatus;
    opticalStatus: OpticalStatus;
    rxPowerDbm: string | null;
    ontRamUsagePct: number;
    currentTrafficMbps: string;
    uptimeSeconds: number;
    scenarioTag: ScenarioTag;
    updatedAt: Date;
  };
}

async function performLiveSync(): Promise<LiveSyncSummary> {
  const trafficPromise = getPppoeTrafficMap()
    .then((map) => ({ ok: true as const, map }))
    .catch((error: unknown) => ({
      ok: false as const,
      error: error instanceof Error ? error.message : 'Gagal mengambil trafik interface PPPoE.',
    }));

  const [
    secrets,
    activeList,
    trafficResult,
    genieDevicesRaw,
    allPackages,
    existingCustomers,
    existingNetworkStates,
  ] = await Promise.all([
    getPppSecrets(),
    getPppActive(),
    trafficPromise,
    getGenieacsDevices(),
    db.select().from(packages).orderBy(asc(packages.speedMbps)),
    db.select().from(customers),
    db.select().from(networkStates),
  ]);

  if (allPackages.length === 0) {
    throw new Error('Tabel packages di Supabase kosong; minimal satu paket wajib tersedia.');
  }

  const warnings: string[] = [];
  const trafficPollSucceeded = trafficResult.ok;
  const trafficMap = trafficResult.ok
    ? trafficResult.map
    : new Map<string, MikrotikPppoeTraffic>();
  if (!trafficResult.ok) {
    warnings.push(`Gagal mengambil trafik real-time PPPoE: ${trafficResult.error}`);
  }

  const activeByUser = new Map<string, MikrotikPppActive>();
  for (const session of activeList) {
    activeByUser.set(session.name, session);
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
  const existingStateByCustomerId = new Map(
    existingNetworkStates.map((state) => [state.customerId, state])
  );

  let importedCount = 0;
  let updatedCount = 0;
  const now = new Date();
  const seenUsernames = new Set<string>();
  const preparedRecords: PreparedSyncRecord[] = [];

  for (const secret of secrets) {
    if (seenUsernames.has(secret.name)) {
      warnings.push(`Duplikat PPP secret untuk ${secret.name} dilewati.`);
      continue;
    }
    seenUsernames.add(secret.name);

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

    if (existing) {
      updatedCount += 1;
    } else {
      importedCount += 1;
    }

    const activeSession = activeByUser.get(secret.name);
    const pppoeStatus: PppoeStatus = activeSession ? 'online' : 'offline';
    const uptimeSeconds = activeSession ? parseMikrotikUptime(activeSession.uptime) : 0;
    const rxPowerDbm = genieDevice?.rxPowerDbm ?? null;
    const ontRamUsagePct = genieDevice ? genieDevice.ramUsagePct : 0;

    const previousState = existing ? existingStateByCustomerId.get(existing.id) : undefined;
    const trafficMbps = resolveSyncedTrafficMbps({
      isOnline: Boolean(activeSession),
      trafficPollSucceeded,
      liveTraffic: trafficMap.get(secret.name),
      previousTrafficMbps: previousState?.currentTrafficMbps,
    });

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

    preparedRecords.push({
      pppoeUsername: secret.name,
      customerValues: {
        fullName,
        phone: existing?.phone ?? '081200000000',
        address: existing?.address ?? 'Lab FTTH RAIHANEX (Auto-Imported)',
        packageId: resolvedPkg.id,
        pppoeUsername: secret.name,
        ontSn: resolvedSn,
        billingStatus,
      },
      networkStatePayload: {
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

  if (preparedRecords.length > 0) {
    const customerIdByUsername = new Map<string, string>();

    for (let i = 0; i < preparedRecords.length; i += UPSERT_BATCH_SIZE) {
      const chunk = preparedRecords.slice(i, i + UPSERT_BATCH_SIZE);
      const upsertedCustomers = await db
        .insert(customers)
        .values(chunk.map((item) => item.customerValues))
        .onConflictDoUpdate({
          target: customers.pppoeUsername,
          set: {
            fullName: sql`excluded.full_name`,
            packageId: sql`excluded.package_id`,
            ontSn: sql`excluded.ont_sn`,
            billingStatus: sql`excluded.billing_status`,
          },
        })
        .returning({
          id: customers.id,
          pppoeUsername: customers.pppoeUsername,
        });

      for (const row of upsertedCustomers) {
        customerIdByUsername.set(row.pppoeUsername, row.id);
      }
    }

    const networkStateRows = preparedRecords
      .map((item) => {
        const customerId = customerIdByUsername.get(item.pppoeUsername);
        if (!customerId) return null;
        return {
          customerId,
          ...item.networkStatePayload,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    for (let i = 0; i < networkStateRows.length; i += UPSERT_BATCH_SIZE) {
      const chunk = networkStateRows.slice(i, i + UPSERT_BATCH_SIZE);
      await db
        .insert(networkStates)
        .values(chunk)
        .onConflictDoUpdate({
          target: networkStates.customerId,
          set: {
            pppoeStatus: sql`excluded.pppoe_status`,
            opticalStatus: sql`excluded.optical_status`,
            rxPowerDbm: sql`excluded.rx_power_dbm`,
            ontRamUsagePct: sql`excluded.ont_ram_usage_pct`,
            currentTrafficMbps: sql`excluded.current_traffic_mbps`,
            uptimeSeconds: sql`excluded.uptime_seconds`,
            scenarioTag: sql`excluded.scenario_tag`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }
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
