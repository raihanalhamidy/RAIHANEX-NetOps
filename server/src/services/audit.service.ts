import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { aiAuditLogs, customers } from '../db/schema.js';
import type { AuditEventType } from '../types/domain.js';

export interface RecordAuditLogInput {
  customerId?: string | null;
  sessionId?: string | null;
  eventType: AuditEventType;
  summary: string;
  details?: Record<string, unknown>;
}

export async function recordAuditLog(input: RecordAuditLogInput) {
  const [created] = await db
    .insert(aiAuditLogs)
    .values({
      customerId: input.customerId ?? null,
      sessionId: input.sessionId ?? null,
      eventType: input.eventType,
      summary: input.summary,
      details: input.details ?? {},
    })
    .returning();

  return created;
}

export async function listAuditLogs(eventType?: AuditEventType, limit = 100) {
  const rows = await db
    .select({
      log: aiAuditLogs,
      customer: {
        id: customers.id,
        fullName: customers.fullName,
        pppoeUsername: customers.pppoeUsername,
      },
    })
    .from(aiAuditLogs)
    .leftJoin(customers, eq(aiAuditLogs.customerId, customers.id))
    .orderBy(desc(aiAuditLogs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 250));

  return rows
    .filter((row) => !eventType || row.log.eventType === eventType)
    .map((row) => ({
      ...row.log,
      customer: row.customer?.id ? row.customer : null,
    }));
}
