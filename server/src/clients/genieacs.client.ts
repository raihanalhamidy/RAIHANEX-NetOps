import { AppError } from '../utils/apiResponse.js';
import { env } from '../utils/env.js';

const REQUEST_TIMEOUT_MS = 5000;

export interface GenieacsParamNode {
  _object?: boolean;
  _value?: unknown;
  _type?: string;
  _timestamp?: string;
}

export interface GenieacsDevice {
  _id: string;
  _lastInform?: string;
  _registered?: string;
  _deviceId?: {
    _Manufacturer?: string;
    _OUI?: string;
    _ProductClass?: string;
    _SerialNumber?: string;
  };
  InternetGatewayDevice?: Record<string, unknown>;
  Device?: Record<string, unknown>;
  VirtualParameters?: Record<string, unknown>;
}

export interface ParsedOntTelemetry {
  deviceId: string;
  serialNumber: string;
  manufacturer: string;
  productClass: string;
  lastInform: string | null;
  uptimeSeconds: number;
  ramUsagePct: number;
  rxPowerDbm: number | null;
  pppoeUsername: string | null;
  pppoeConnectionStatus: string | null;
}

export interface GenieacsConnectionTestResult {
  connected: boolean;
  nbiUrl: string;
  latencyMs: number;
  devicesCount?: number;
  error?: string;
}

export function getGenieacsUrl(): string {
  return (process.env.GENIEACS_NBI_URL ?? env.GENIEACS_NBI_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
}

function requireGenieacsUrl(): string {
  const url = getGenieacsUrl();
  if (!url) {
    throw new AppError('Konfigurasi GENIEACS_NBI_URL belum diisi di server/.env.', 503);
  }
  return url;
}

async function genieacsRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = requireGenieacsUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Koneksi timeout atau gagal';
    throw new AppError(`Gagal terhubung ke GenieACS NBI (${baseUrl}): ${reason}`, 502);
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
    const detail = typeof parsed === 'string' && parsed ? parsed : `HTTP ${response.status}`;
    throw new AppError(`GenieACS NBI error (${normalizedPath}): ${detail}`, 502);
  }

  return parsed as T;
}

function getNestedValue(root: unknown, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = root;
  for (const part of parts) {
    if (!current || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  if (current && typeof current === 'object' && '_value' in current) {
    return (current as GenieacsParamNode)._value;
  }
  return current;
}

function parseNumericParam(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    const num = Number(val.trim());
    if (Number.isFinite(num)) return num;
  }
  return null;
}

function normalizeRxPowerDbm(raw: unknown): number | null {
  const parsed = parseNumericParam(raw);
  if (parsed === null) return null;
  // Beberapa ONT Huawei/ZTE melaporkan 0.01 dBm (mis. -2050 = -20.50 dBm)
  if (parsed < -100) {
    return Number((parsed / 100).toFixed(2));
  }
  return Number(parsed.toFixed(2));
}

export function parseOntTelemetry(device: GenieacsDevice): ParsedOntTelemetry {
  const snRaw =
    device._deviceId?._SerialNumber ??
    getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.SerialNumber') ??
    getNestedValue(device, 'Device.DeviceInfo.SerialNumber') ??
    device._id;

  const serialNumber = String(snRaw ?? '').trim().toUpperCase();
  const manufacturer = String(
    device._deviceId?._Manufacturer ??
      getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.Manufacturer') ??
      'Unknown'
  );
  const productClass = String(
    device._deviceId?._ProductClass ??
      getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.ProductClass') ??
      'ONT'
  );

  const uptimeRaw =
    parseNumericParam(getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.UpTime')) ??
    parseNumericParam(getNestedValue(device, 'Device.DeviceInfo.UpTime')) ??
    0;

  const memTotal = parseNumericParam(
    getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.MemoryStatus.Total') ??
      getNestedValue(device, 'Device.DeviceInfo.MemoryStatus.Total')
  );
  const memFree = parseNumericParam(
    getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.MemoryStatus.Free') ??
      getNestedValue(device, 'Device.DeviceInfo.MemoryStatus.Free')
  );
  const memUsageDirect = parseNumericParam(
    getNestedValue(device, 'InternetGatewayDevice.DeviceInfo.MemoryStatus.UsagePercent')
  );

  let ramUsagePct = 35;
  if (memTotal !== null && memTotal > 0 && memFree !== null && memFree >= 0) {
    ramUsagePct = Math.min(100, Math.max(0, Math.round(((memTotal - memFree) / memTotal) * 100)));
  } else if (memUsageDirect !== null) {
    ramUsagePct = Math.min(100, Math.max(0, Math.round(memUsageDirect)));
  }

  const rxCandidates = [
    getNestedValue(device, 'InternetGatewayDevice.WANDevice.1.X_GponInterafceConfig.RXPower'),
    getNestedValue(device, 'InternetGatewayDevice.WANDevice.1.X_HW_GponInterfaceConfig.RXPower'),
    getNestedValue(device, 'InternetGatewayDevice.WANDevice.1.X_ZTE-COM_GponInterfaceConfig.RxPower'),
    getNestedValue(device, 'InternetGatewayDevice.WANDevice.1.X_CT-COM_GponInterfaceConfig.RXPower'),
    getNestedValue(device, 'InternetGatewayDevice.WANDevice.1.WANPONInterfaceConfig.RXPower'),
    getNestedValue(device, 'Device.Optical.Interface.1.RxPower'),
    getNestedValue(device, 'VirtualParameters.RXPower'),
  ];

  let rxPowerDbm: number | null = null;
  for (const candidate of rxCandidates) {
    const normalized = normalizeRxPowerDbm(candidate);
    if (normalized !== null) {
      rxPowerDbm = normalized;
      break;
    }
  }

  const pppoeUsernameRaw = getNestedValue(
    device,
    'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.Username'
  );
  const pppoeStatusRaw = getNestedValue(
    device,
    'InternetGatewayDevice.WANDevice.1.WANConnectionDevice.1.WANPPPConnection.1.ConnectionStatus'
  );

  return {
    deviceId: device._id,
    serialNumber,
    manufacturer,
    productClass,
    lastInform: device._lastInform ?? null,
    uptimeSeconds: Math.max(0, Math.round(uptimeRaw)),
    ramUsagePct,
    rxPowerDbm,
    pppoeUsername: typeof pppoeUsernameRaw === 'string' ? pppoeUsernameRaw : null,
    pppoeConnectionStatus: typeof pppoeStatusRaw === 'string' ? pppoeStatusRaw : null,
  };
}

export async function getDevices(): Promise<GenieacsDevice[]> {
  const result = await genieacsRequest<GenieacsDevice[]>('/devices');
  return Array.isArray(result) ? result : [];
}

export async function findDeviceBySn(ontSn: string): Promise<GenieacsDevice | null> {
  const targetSn = ontSn.trim().toUpperCase();
  const devices = await getDevices();
  for (const device of devices) {
    const parsed = parseOntTelemetry(device);
    if (parsed.serialNumber === targetSn) {
      return device;
    }
  }
  return null;
}

export async function rebootDevice(deviceId: string): Promise<Record<string, unknown>> {
  const encodedId = encodeURIComponent(deviceId);
  const result = await genieacsRequest<Record<string, unknown>>(
    `/devices/${encodedId}/tasks?timeout=5000&connection_request`,
    {
      method: 'POST',
      body: JSON.stringify({ name: 'reboot' }),
    }
  );
  return result ?? { status: 'submitted', deviceId };
}

export async function testGenieacsConnection(): Promise<GenieacsConnectionTestResult> {
  const nbiUrl = getGenieacsUrl();
  const startedAt = performance.now();

  try {
    const devices = await getDevices();
    return {
      connected: true,
      nbiUrl,
      latencyMs: Math.round(performance.now() - startedAt),
      devicesCount: devices.length,
    };
  } catch (error) {
    return {
      connected: false,
      nbiUrl: nbiUrl || '(belum dikonfigurasi)',
      latencyMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.message : 'Koneksi GenieACS gagal.',
    };
  }
}
