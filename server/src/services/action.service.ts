import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { aiActionRequests, customers, packages, tickets } from '../db/schema.js';
import { getNetworkAdapter } from '../adapters/network.adapter.js';
import type { ActionStatus, ActionType, TicketPriority } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from './audit.service.js';

export interface CreateActionRequestInput {
  customerId: string;
  sessionId?: string | null;
  actionType: ActionType;
  reason: string;
  payload?: Record<string, unknown>;
}

export async function createActionRequest(input: CreateActionRequestInput) {
  const [created] = await db
    .insert(aiActionRequests)
    .values({
      customerId: input.customerId,
      sessionId: input.sessionId ?? null,
      actionType: input.actionType,
      reason: input.reason,
      payload: input.payload ?? {},
      status: 'pending',
    })
    .returning();

  return created;
}

export async function listActionRequests(statusFilter?: ActionStatus) {
  const rows = await db
    .select({
      action: aiActionRequests,
      customer: {
        id: customers.id,
        fullName: customers.fullName,
        pppoeUsername: customers.pppoeUsername,
        ontSn: customers.ontSn,
        billingStatus: customers.billingStatus,
      },
      package: {
        id: packages.id,
        name: packages.name,
        speedMbps: packages.speedMbps,
      },
    })
    .from(aiActionRequests)
    .innerJoin(customers, eq(aiActionRequests.customerId, customers.id))
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .orderBy(desc(aiActionRequests.createdAt));

  return rows
    .filter((row) => !statusFilter || row.action.status === statusFilter)
    .map((row) => ({
      ...row.action,
      customer: row.customer,
      package: row.package,
    }));
}

export async function approveActionRequest(actionId: string, adminNote?: string) {
  const claimedAt = new Date();
  const claimedRows = await db
    .update(aiActionRequests)
    .set({
      status: 'approved',
      decidedAt: claimedAt,
    })
    .where(and(eq(aiActionRequests.id, actionId), eq(aiActionRequests.status, 'pending')))
    .returning();

  if (claimedRows.length === 0) {
    const existing = await db
      .select({ status: aiActionRequests.status })
      .from(aiActionRequests)
      .where(eq(aiActionRequests.id, actionId))
      .limit(1);

    if (existing.length === 0) {
      throw new AppError('Permintaan aksi tidak ditemukan.', 404);
    }

    throw new AppError(
      `Permintaan aksi sudah diproses dengan status '${existing[0].status}'.`,
      409
    );
  }

  const action = claimedRows[0];
  const customerRows = await db
    .select()
    .from(customers)
    .where(eq(customers.id, action.customerId))
    .limit(1);

  if (customerRows.length === 0) {
    throw new AppError('Pelanggan untuk permintaan aksi tidak ditemukan.', 404);
  }

  const customer = customerRows[0];
  const payload = (action.payload ?? {}) as Record<string, unknown>;
  let executionResult: Record<string, unknown> = {};

  await recordAuditLog({
    customerId: customer.id,
    sessionId: action.sessionId,
    eventType: 'action_approved',
    summary: `Admin menyetujui aksi '${action.actionType}' untuk ${customer.fullName}.`,
    details: {
      actionRequestId: action.id,
      actionType: action.actionType,
      adminNote: adminNote ?? null,
    },
  });

  try {
    if (action.actionType === 'create_ticket') {
      const rawPriority = typeof payload.priority === 'string' ? payload.priority : 'high';
      const validPriority: TicketPriority = ['low', 'medium', 'high', 'critical'].includes(
        rawPriority
      )
        ? (rawPriority as TicketPriority)
        : 'high';

      const title =
        typeof payload.title === 'string' && payload.title.trim().length > 0
          ? payload.title.trim()
          : `Gangguan Jaringan — ${customer.fullName}`;

      const description =
        typeof payload.description === 'string' && payload.description.trim().length > 0
          ? payload.description.trim()
          : action.reason;

      const [createdTicket] = await db
        .insert(tickets)
        .values({
          customerId: customer.id,
          title,
          description,
          priority: validPriority,
          status: 'open',
          createdBy: 'ai',
        })
        .returning();

      executionResult = {
        type: 'ticket_created',
        ticketId: createdTicket.id,
        title: createdTicket.title,
        priority: createdTicket.priority,
      };
    } else {
      const adapter = getNetworkAdapter();

      if (action.actionType === 'kick_pppoe') {
        const res = await adapter.kickPppoe(customer.id);
        executionResult = { ...res };
      } else if (action.actionType === 'reboot_ont') {
        const res = await adapter.rebootOnt(customer.id);
        executionResult = { ...res };
      } else if (action.actionType === 'open_isolation') {
        const res = await adapter.openIsolation(customer.id);
        executionResult = { ...res };
      } else if (action.actionType === 'boost_bandwidth') {
        const boostMbps =
          typeof payload.boost_mbps === 'number' ? payload.boost_mbps : undefined;
        const durationMinutes =
          typeof payload.duration_minutes === 'number' ? payload.duration_minutes : undefined;
        const res = await adapter.boostBandwidth(customer.id, boostMbps, durationMinutes);
        executionResult = { ...res };
      } else {
        throw new AppError(`Jenis aksi '${action.actionType}' tidak dikenal.`, 400);
      }
    }
  } catch (error) {
    // DB constraint ai_action_requests_status_check hanya mengizinkan
    // pending | approved | rejected | executed (tidak ada 'failed'),
    // sehingga status tetap 'approved' agar aksi tidak tereksekusi ganda.
    const errorMessage = error instanceof Error ? error.message : 'Eksekusi aksi gagal.';
    try {
      await recordAuditLog({
        customerId: customer.id,
        sessionId: action.sessionId,
        eventType: 'action_executed',
        summary: `Eksekusi aksi '${action.actionType}' untuk ${customer.fullName} gagal: ${errorMessage}`,
        details: {
          actionRequestId: action.id,
          actionType: action.actionType,
          event: 'failed',
          failed: true,
          error: errorMessage,
        },
      });
    } catch {
      // Jangan tutupi error utama dari eksekusi aksi
    }
    throw error;
  }

  const [updated] = await db
    .update(aiActionRequests)
    .set({
      status: 'executed',
      decidedAt: new Date(),
    })
    .where(eq(aiActionRequests.id, actionId))
    .returning();

  await recordAuditLog({
    customerId: customer.id,
    sessionId: action.sessionId,
    eventType: 'action_executed',
    summary: `Aksi '${action.actionType}' untuk ${customer.fullName} selesai dieksekusi.`,
    details: {
      actionRequestId: action.id,
      actionType: action.actionType,
      executionResult,
    },
  });

  return {
    actionRequest: updated ?? action,
    executionResult,
  };
}

export async function rejectActionRequest(actionId: string, adminNote?: string) {
  const updatedRows = await db
    .update(aiActionRequests)
    .set({
      status: 'rejected',
      decidedAt: new Date(),
    })
    .where(and(eq(aiActionRequests.id, actionId), eq(aiActionRequests.status, 'pending')))
    .returning();

  if (updatedRows.length === 0) {
    const existing = await db
      .select({ status: aiActionRequests.status })
      .from(aiActionRequests)
      .where(eq(aiActionRequests.id, actionId))
      .limit(1);

    if (existing.length === 0) {
      throw new AppError('Permintaan aksi tidak ditemukan.', 404);
    }

    throw new AppError(
      `Permintaan aksi sudah diproses dengan status '${existing[0].status}'.`,
      409
    );
  }

  const updated = updatedRows[0];
  const customerRows = await db
    .select()
    .from(customers)
    .where(eq(customers.id, updated.customerId))
    .limit(1);
  const customer = customerRows[0];

  await recordAuditLog({
    customerId: updated.customerId,
    sessionId: updated.sessionId,
    eventType: 'action_rejected',
    summary: `Admin menolak usulan aksi '${updated.actionType}' untuk ${customer?.fullName ?? updated.customerId}.`,
    details: {
      actionRequestId: updated.id,
      actionType: updated.actionType,
      reason: updated.reason,
      adminNote: adminNote ?? null,
    },
  });

  return updated;
}
