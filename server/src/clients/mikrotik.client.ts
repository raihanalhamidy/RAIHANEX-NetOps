import { AppError } from '../utils/apiResponse.js';
import { env } from '../utils/env.js';

const DEFAULT_REQUEST_TIMEOUT_MS = 5000;

function getRequestTimeoutMs(): number {
  const raw = process.env.MIKROTIK_TIMEOUT_MS;
  if (!raw) return DEFAULT_REQUEST_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : DEFAULT_REQUEST_TIMEOUT_MS;
}

export interface MikrotikSystemResource {
  version: string;
  'board-name'?: string;
  platform?: string;
  uptime?: string;
  'cpu-load'?: string;
  'free-memory'?: string;
  'total-memory'?: string;
  'architecture-name'?: string;
}

export interface MikrotikPppSecret {
  '.id': string;
  name: string;
  password?: string;
  service?: string;
  profile: string;
  disabled?: string;
  comment?: string;
}

export interface MikrotikPppActive {
  '.id': string;
  name: string;
  service?: string;
  'caller-id'?: string;
  address?: string;
  uptime?: string;
  'session-id'?: string;
  comment?: string;
}

export interface MikrotikPppProfile {
  '.id': string;
  name: string;
  'local-address'?: string;
  'remote-address'?: string;
  'rate-limit'?: string;
}

export interface MikrotikSimpleQueue {
  '.id': string;
  name: string;
  target?: string;
  'max-limit'?: string;
  rate?: string;
  dynamic?: string;
  disabled?: string;
  comment?: string;
}

export interface MikrotikInterface {
  '.id'?: string;
  name: string;
  type?: string;
  running?: string;
}

export interface MikrotikMonitorTrafficEntry {
  name?: string;
  'rx-bits-per-second'?: string | number;
  'tx-bits-per-second'?: string | number;
}

export interface MikrotikPppoeTraffic {
  rxMbps: number;
  txMbps: number;
  peakMbps: number;
}

export interface MikrotikConnectionTestResult {
  connected: boolean;
  host: string;
  latencyMs: number;
  version?: string;
  boardName?: string;
  uptime?: string;
  secretsCount?: number;
  activeCount?: number;
  error?: string;
}

function getMikrotikConfig() {
  const host = (process.env.MIKROTIK_HOST ?? env.MIKROTIK_HOST ?? '').trim().replace(/\/+$/, '');
  const user = (process.env.MIKROTIK_USER ?? env.MIKROTIK_USER ?? '').trim();
  const pass = (process.env.MIKROTIK_PASS ?? env.MIKROTIK_PASS ?? '').trim();

  if (!host || !user || !pass) {
    throw new AppError(
      'Konfigurasi MIKROTIK_HOST, MIKROTIK_USER, atau MIKROTIK_PASS belum diisi di server/.env.',
      503
    );
  }

  const authToken = Buffer.from(`${user}:${pass}`, 'utf8').toString('base64');
  return { host, user, authHeader: `Basic ${authToken}` };
}

export function getMikrotikHost(): string {
  return (process.env.MIKROTIK_HOST ?? env.MIKROTIK_HOST ?? '').trim().replace(/\/+$/, '');
}

async function mikrotikRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const { host, authHeader } = getMikrotikConfig();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${host}/rest${normalizedPath}`;

  const timeoutSignal = AbortSignal.timeout(getRequestTimeoutMs());
  const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Koneksi timeout atau gagal';
    throw new AppError(`Gagal terhubung ke MikroTik (${host}): ${reason}`, 502);
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const errObj =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const detail =
      (typeof errObj?.detail === 'string' && errObj.detail) ||
      (typeof errObj?.message === 'string' && errObj.message) ||
      `HTTP ${response.status}`;
    throw new AppError(`MikroTik REST API error (${normalizedPath}): ${detail}`, 502);
  }

  return parsed as T;
}

export async function getSystemResource(): Promise<MikrotikSystemResource> {
  return mikrotikRequest<MikrotikSystemResource>('/system/resource');
}

export async function getPppSecrets(): Promise<MikrotikPppSecret[]> {
  const result = await mikrotikRequest<MikrotikPppSecret[]>('/ppp/secret');
  return Array.isArray(result) ? result : [];
}

export async function getPppActive(): Promise<MikrotikPppActive[]> {
  const result = await mikrotikRequest<MikrotikPppActive[]>('/ppp/active');
  return Array.isArray(result) ? result : [];
}

export async function getPppProfiles(): Promise<MikrotikPppProfile[]> {
  const result = await mikrotikRequest<MikrotikPppProfile[]>('/ppp/profile');
  return Array.isArray(result) ? result : [];
}

export async function getSimpleQueues(): Promise<MikrotikSimpleQueue[]> {
  const result = await mikrotikRequest<MikrotikSimpleQueue[]>('/queue/simple');
  return Array.isArray(result) ? result : [];
}

const MONITOR_TRAFFIC_CHUNK_SIZE = 50;

export function parseRouterOsRateToMbps(raw: string | number | undefined): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Number((raw / 1_000_000).toFixed(2));
  }

  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(bps|kbps|mbps|gbps|k|m|g)?$/i);
  if (!match) return 0;

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return 0;

  const unit = (match[2] ?? 'bps').toLowerCase();
  let bps: number;
  if (unit === 'g' || unit === 'gbps') {
    bps = value * 1_000_000_000;
  } else if (unit === 'm' || unit === 'mbps') {
    bps = value * 1_000_000;
  } else if (unit === 'k' || unit === 'kbps') {
    bps = value * 1_000;
  } else {
    bps = value;
  }

  return Number((bps / 1_000_000).toFixed(2));
}

function extractPppoeUsername(interfaceName: string): string {
  const trimmed = interfaceName.trim();
  if (trimmed.startsWith('<pppoe-') && trimmed.endsWith('>')) {
    return trimmed.slice('<pppoe-'.length, -1);
  }
  return trimmed;
}

export async function getPppoeTrafficMap(): Promise<Map<string, MikrotikPppoeTraffic>> {
  const interfaces = await mikrotikRequest<MikrotikInterface[]>(
    '/interface?type=pppoe-in&running=true&.proplist=name'
  );

  const trafficMap = new Map<string, MikrotikPppoeTraffic>();
  if (!Array.isArray(interfaces) || interfaces.length === 0) {
    return trafficMap;
  }

  const interfaceNames = interfaces
    .map((iface) => iface?.name?.trim())
    .filter((name): name is string => Boolean(name));

  if (interfaceNames.length === 0) {
    return trafficMap;
  }

  for (let i = 0; i < interfaceNames.length; i += MONITOR_TRAFFIC_CHUNK_SIZE) {
    const chunk = interfaceNames.slice(i, i + MONITOR_TRAFFIC_CHUNK_SIZE);
    const rawStats = await mikrotikRequest<
      MikrotikMonitorTrafficEntry[] | MikrotikMonitorTrafficEntry
    >('/interface/monitor-traffic', {
      method: 'POST',
      body: JSON.stringify({
        interface: chunk.join(','),
        once: '',
      }),
    });

    const entries = Array.isArray(rawStats)
      ? rawStats
      : rawStats && typeof rawStats === 'object'
        ? [rawStats]
        : [];

    for (const entry of entries) {
      const rawName = entry?.name ?? (chunk.length === 1 ? chunk[0] : undefined);
      if (!rawName) continue;
      const username = extractPppoeUsername(rawName);
      if (!username) continue;

      const rxMbps = parseRouterOsRateToMbps(entry['rx-bits-per-second']);
      const txMbps = parseRouterOsRateToMbps(entry['tx-bits-per-second']);
      const peakMbps = Math.max(rxMbps, txMbps);
      trafficMap.set(username, { rxMbps, txMbps, peakMbps });
    }
  }

  return trafficMap;
}

async function getPppSecretByUsername(username: string): Promise<MikrotikPppSecret | undefined> {
  const result = await mikrotikRequest<MikrotikPppSecret[]>(
    `/ppp/secret?name=${encodeURIComponent(username)}`
  );
  return Array.isArray(result) ? result.find((s) => s.name === username) : undefined;
}

async function getPppProfileByName(profileName: string): Promise<MikrotikPppProfile | undefined> {
  const result = await mikrotikRequest<MikrotikPppProfile[]>(
    `/ppp/profile?name=${encodeURIComponent(profileName)}`
  );
  return Array.isArray(result) ? result.find((p) => p.name === profileName) : undefined;
}

export async function kickPppActive(username: string): Promise<{
  kickedCount: number;
  sessions: Array<{ id: string; address?: string; sessionId?: string }>;
}> {
  const activeSessions = await mikrotikRequest<MikrotikPppActive[]>(
    `/ppp/active?name=${encodeURIComponent(username)}`
  );
  const matching = Array.isArray(activeSessions)
    ? activeSessions.filter((s) => s.name === username)
    : [];

  const kicked: Array<{ id: string; address?: string; sessionId?: string }> = [];
  for (const session of matching) {
    await mikrotikRequest<void>(`/ppp/active/${encodeURIComponent(session['.id'])}`, {
      method: 'DELETE',
    });
    kicked.push({
      id: session['.id'],
      address: session.address,
      sessionId: session['session-id'],
    });
  }

  return {
    kickedCount: kicked.length,
    sessions: kicked,
  };
}

export async function setPppSecretProfile(
  username: string,
  profileName: string
): Promise<MikrotikPppSecret> {
  const target = await getPppSecretByUsername(username);
  if (!target) {
    throw new AppError(`PPP secret untuk '${username}' tidak ditemukan di MikroTik.`, 404);
  }

  return mikrotikRequest<MikrotikPppSecret>(`/ppp/secret/${encodeURIComponent(target['.id'])}`, {
    method: 'PATCH',
    body: JSON.stringify({ profile: profileName }),
  });
}

export async function ensureBoostProfile(
  boostMbps: number,
  baseProfileName?: string
): Promise<string> {
  const cleanMbps = Math.max(1, Math.round(boostMbps));
  const profileName = `Boost-${cleanMbps}M`;
  const existing = await getPppProfileByName(profileName);
  const rateLimit = `${cleanMbps}M/${cleanMbps}M`;

  if (!existing) {
    const body: Record<string, string> = {
      name: profileName,
      'rate-limit': rateLimit,
    };

    if (baseProfileName) {
      const baseProfile = await getPppProfileByName(baseProfileName);
      if (baseProfile?.['local-address']) {
        body['local-address'] = baseProfile['local-address'];
      }
      if (baseProfile?.['remote-address']) {
        body['remote-address'] = baseProfile['remote-address'];
      }
    }

    await mikrotikRequest<MikrotikPppProfile>('/ppp/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  } else if (existing['rate-limit'] !== rateLimit) {
    await mikrotikRequest<MikrotikPppProfile>(
      `/ppp/profile/${encodeURIComponent(existing['.id'])}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ 'rate-limit': rateLimit }),
      }
    );
  }

  return profileName;
}

export async function boostCustomerBandwidth(
  username: string,
  boostMbps: number
): Promise<{
  profileName: string;
  rateLimit: string;
  kickedActiveCount: number;
}> {
  const targetSecret = await getPppSecretByUsername(username);
  if (!targetSecret) {
    throw new AppError(`PPP secret untuk '${username}' tidak ditemukan di MikroTik.`, 404);
  }

  const profileName = await ensureBoostProfile(boostMbps, targetSecret.profile);
  await mikrotikRequest<MikrotikPppSecret>(
    `/ppp/secret/${encodeURIComponent(targetSecret['.id'])}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ profile: profileName }),
    }
  );
  const kickResult = await kickPppActive(username);

  const cleanMbps = Math.max(1, Math.round(boostMbps));
  return {
    profileName,
    rateLimit: `${cleanMbps}M/${cleanMbps}M`,
    kickedActiveCount: kickResult.kickedCount,
  };
}

export async function testMikrotikConnection(): Promise<MikrotikConnectionTestResult> {
  const host = getMikrotikHost();
  const startedAt = performance.now();

  try {
    const [resource, secrets, active] = await Promise.all([
      getSystemResource(),
      getPppSecrets(),
      getPppActive(),
    ]);
    return {
      connected: true,
      host,
      latencyMs: Math.round(performance.now() - startedAt),
      version: resource.version,
      boardName: resource['board-name'],
      uptime: resource.uptime,
      secretsCount: secrets.length,
      activeCount: active.length,
    };
  } catch (error) {
    return {
      connected: false,
      host: host || '(belum dikonfigurasi)',
      latencyMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.message : 'Koneksi MikroTik gagal.',
    };
  }
}
