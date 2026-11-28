import { sql } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { listActiveAlerts } from '../services/customer.service.js';
import { getDashboardSummary } from '../services/dashboard.service.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { env, getGeminiModelId, getGoogleApiKey } from '../utils/env.js';

const alertsQuerySchema = z.object({
  severity: z.enum(['all', 'critical', 'warning']).optional().default('all'),
});

export async function getHealth(_req: Request, res: Response) {
  try {
    await db.execute(sql`SELECT 1`);
    const apiKey = getGoogleApiKey();
    return sendSuccess(res, {
      status: 'ok',
      database: 'connected',
      networkMode: env.NETWORK_MODE,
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
