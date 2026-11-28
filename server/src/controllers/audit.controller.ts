import type { Request, Response } from 'express';
import { z } from 'zod';
import { listAuditLogs } from '../services/audit.service.js';
import { AUDIT_EVENT_TYPES } from '../types/domain.js';
import { sendSuccess } from '../utils/apiResponse.js';

const auditQuerySchema = z.object({
  event_type: z.enum(AUDIT_EVENT_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(250).optional().default(100),
});

export async function getAuditLogs(req: Request, res: Response) {
  const query = auditQuerySchema.parse(req.query);
  const data = await listAuditLogs(query.event_type, query.limit);
  return sendSuccess(res, data);
}
