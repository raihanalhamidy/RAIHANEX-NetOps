import { sql } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { testGenieacsConnection } from '../clients/genieacs.client.js';
import { testMikrotikConnection } from '../clients/mikrotik.client.js';
import { db } from '../db/index.js';
import { listActiveAlerts } from '../services/customer.service.js';
import { getDashboardSummary } from '../services/dashboard.service.js';
import { runLiveSync } from '../services/live-sync.service.js';
import {
  getNetworkMode,
  getSyncMetadata,
  setNetworkMode,
  type LiveSyncSummary,
} from '../services/network-mode.service.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { getGeminiModelId, getGoogleApiKey } from '../utils/env.js';

const alertsQuerySchema = z.object({
  severity: z.enum(['all', 'critical', 'warning']).optional().default('all'),
});

const systemModeBodySchema = z.object({
  mode: z.enum(['LIVE', 'SIMULATION']),
});

export async function getHealth(_req: Request, res: Response) {
  try {
    await db.execute(sql`SELECT 1`);
    const apiKey = getGoogleApiKey();
    return sendSuccess(res, {
      status: 'ok',
      database: 'connected',
      networkMode: getNetworkMode(),
      geminiConfigured: Boolean(apiKey) && apiKey !== 'your_gemini_api_key_here',
      geminiModel: getGeminiModelId(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Koneksi database gagal.';
    return sendError(res, `Database health check gagal: ${message}`, 503);
  }
}

export async function getDashboard(_req: Request, res: Response) {
  const summary = await getDashboardSummary();
  return sendSuccess(res, summary);
}

export async function getAlerts(req: Request, res: Response) {
  const query = alertsQuerySchema.parse(req.query);
  const alerts = await listActiveAlerts(query.severity);
  return sendSuccess(res, alerts);
}

export async function getSystemStatus(_req: Request, res: Response) {
  const [mikrotik, genieacs] = await Promise.all([
    testMikrotikConnection(),
    testGenieacsConnection(),
  ]);

  const syncMeta = getSyncMetadata();

  return sendSuccess(res, {
    networkMode: getNetworkMode(),
    lastSyncedAt: syncMeta.lastSyncedAt,
    lastSyncSummary: syncMeta.lastSyncSummary,
    lastSyncError: syncMeta.lastSyncError,
    mikrotik,
    genieacs,
  });
}

export async function postSystemMode(req: Request, res: Response) {
  const { mode } = systemModeBodySchema.parse(req.body);
  const previousMode = getNetworkMode();
  const activeMode = setNetworkMode(mode);

  let syncSummary: LiveSyncSummary | null = null;
  let syncError: string | null = null;

  if (activeMode === 'LIVE') {
    try {
      syncSummary = await runLiveSync();
    } catch (error) {
      syncError = error instanceof Error ? error.message : 'Auto-sync gagal.';
    }
  }

  return sendSuccess(res, {
    previousMode,
    networkMode: activeMode,
    syncSummary,
    syncError,
  });
}

export async function postTestConnection(_req: Request, res: Response) {
  const [mikrotik, genieacs] = await Promise.all([
    testMikrotikConnection(),
    testGenieacsConnection(),
  ]);

  return sendSuccess(res, {
    testedAt: new Date().toISOString(),
    allConnected: mikrotik.connected && genieacs.connected,
    mikrotik,
    genieacs,
  });
}

export async function postSystemSync(_req: Request, res: Response) {
  const summary = await runLiveSync();
  return sendSuccess(res, summary);
}
