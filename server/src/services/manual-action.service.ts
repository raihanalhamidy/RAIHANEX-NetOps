import { eq } from 'drizzle-orm';
import { getNetworkAdapter, type NetworkActionResult } from '../adapters/network.adapter.js';
import { db } from '../db/index.js';
import { customers } from '../db/schema.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from './audit.service.js';
import { getCustomerDetail } from './customer.service.js';
import { getNetworkMode } from './network-mode.service.js';

export const MANUAL_ACTION_TYPES = [
  'kick_pppoe',
  'reboot_ont',
  'open_isolation',
  'boost_bandwidth',
] as const;

export type ManualActionType = (typeof MANUAL_ACTION_TYPES)[number];

export interface ExecuteManualActionInput {
  customerId: string;
  actionType: ManualActionType;
  reason?: string;
  actor?: string;
}

export async function executeManualCustomerAction(input: ExecuteManualActionInput) {
  const { customerId, actionType } = input;
  const reason = input.reason?.trim() || null;
  const actorLabel = input.actor?.trim() || 'NOC Admin';

  const rows = await db
    .select()
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1);

  if (rows.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const customer = rows[0];
  const adapter = getNetworkAdapter();
  const mode = getNetworkMode();

  let result: NetworkActionResult;

  try {
    if (actionType === 'kick_pppoe') {
      result = await adapter.kickPppoe(customer.id);
    } else if (actionType === 'reboot_ont') {
      result = await adapter.rebootOnt(customer.id);
    } else if (actionType === 'open_isolation') {
      result = await adapter.openIsolation(customer.id);
    } else if (actionType === 'boost_bandwidth') {
      result = await adapter.boostBandwidth(customer.id);
    } else {
      throw new AppError(`Jenis aksi '${String(actionType)}' tidak didukung.`, 400);
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Gagal mengeksekusi aksi jaringan.';

    try {
      await recordAuditLog({
        customerId: customer.id,
        sessionId: null,
        eventType: 'action_executed',
        summary: `${actorLabel} gagal mengeksekusi '${actionType}' untuk ${customer.fullName}: ${errorMessage}`,
        details: {
          actor: actorLabel,
          source: 'manual_noc_drawer',
          event: 'failed',
          actionType,
          customerId: customer.id,
          reason,
          mode,
          executionResult: {
            success: false,
            mode,
            error: errorMessage,
          },
        },
      });
    } catch {
      // Jangan tutupi error eksekusi asli apabila pencatatan audit gagal
    }

    throw error;
  }

  await recordAuditLog({
    customerId: customer.id,
    sessionId: null,
    eventType: 'action_executed',
    summary: `${actorLabel} mengeksekusi '${actionType}' secara langsung untuk ${customer.fullName}.`,
    details: {
      actor: actorLabel,
      source: 'manual_noc_drawer',
      event: 'executed',
      actionType,
      customerId: customer.id,
      reason,
      mode: result.mode,
      executionResult: { ...result },
    },
  });

  const latestCustomer = await getCustomerDetail(customer.id);

  return {
    executed: result.success,
    actionType,
    mode: result.mode,
    message: result.message,
    executionResult: result,
    customer: latestCustomer,
  };
}
