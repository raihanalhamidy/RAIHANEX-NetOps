import { AppError } from '../utils/apiResponse.js';
import { env } from '../utils/env.js';

const REQUEST_TIMEOUT_MS = 5000;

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

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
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

export async function kickPppActive(username: string): Promise<{
  kickedCount: number;
  sessions: Array<{ id: string; address?: string; sessionId?: string }>;
}> {
  const activeSessions = await getPppActive();
  const matching = activeSessions.filter((s) => s.name === username);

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
  const secrets = await getPppSecrets();
  const target = secrets.find((s) => s.name === username);
  if (!target) {
    throw new AppError(`PPP secret untuk '${username}' tidak ditemukan di MikroTik.`, 404);
  }

  return mikrotikRequest<MikrotikPppSecret>(`/ppp/secret/${encodeURIComponent(target['.id'])}`, {
    method: 'PATCH',
    body: JSON.stringify({ profile: profileName }),
  });
}

export async function ensureBoostProfile(boostMbps: number): Promise<string> {
  const cleanMbps = Math.max(1, Math.round(boostMbps));
  const profileName = `Boost-${cleanMbps}M`;
  const profiles = await getPppProfiles();
  const existing = profiles.find((p) => p.name === profileName);
  const rateLimit = `${cleanMbps}M/${cleanMbps}M`;

  if (!existing) {
    await mikrotikRequest<MikrotikPppProfile>('/ppp/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: profileName,
        'local-address': '10.10.10.1',
        'remote-address': 'pool-pppoe',
        'rate-limit': rateLimit,
      }),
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
  const profileName = await ensureBoostProfile(boostMbps);
  await setPppSecretProfile(username, profileName);
  const kickResult = await kickPppActive(username);

  return {
    profileName,
    rateLimit: `${Math.max(1, Math.round(boostMbps))}M/${Math.max(1, Math.round(boostMbps))}M`,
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
