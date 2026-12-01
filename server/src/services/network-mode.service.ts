import { env } from '../utils/env.js';

export type NetworkMode = 'LIVE' | 'SIMULATION';

export interface LiveSyncSummary {
  syncedAt: string;
  importedCount: number;
  updatedCount: number;
  totalCustomers: number;
  activePppoeCount: number;
  genieacsOntCount: number;
  warnings: string[];
}

let currentNetworkMode: NetworkMode = env.NETWORK_MODE;
let lastSyncedAt: string | null = null;
let lastSyncSummary: LiveSyncSummary | null = null;
let lastSyncError: string | null = null;

export function getNetworkMode(): NetworkMode {
  return currentNetworkMode;
}

export function setNetworkMode(mode: NetworkMode): NetworkMode {
  currentNetworkMode = mode;
  return currentNetworkMode;
}

export function recordSyncSuccess(summary: LiveSyncSummary): void {
  lastSyncedAt = summary.syncedAt;
  lastSyncSummary = summary;
  lastSyncError = null;
}

export function recordSyncFailure(message: string): void {
  lastSyncError = message;
}

export function getSyncMetadata() {
  return {
    lastSyncedAt,
    lastSyncSummary,
    lastSyncError,
  };
}
