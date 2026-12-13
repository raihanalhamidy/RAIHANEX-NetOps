import type { NocTone } from '@/config/noc-thresholds';
import type { AuditLogItem } from '@/types/netops';

export type AuditActor = 'AI' | 'Admin' | 'System';

export interface ParsedAuditRow {
  eventLabel: string;
  eventTone: NocTone;
  actor: AuditActor;
  actionName: string | null;
  targetPrimary: string;
  targetSecondary: string;
}

export interface ParseAuditOptions {
  systemFallback?: string;
  globalFallback?: string;
}

export function parseAuditLogRow(
  log: AuditLogItem,
  options?: ParseAuditOptions
): ParsedAuditRow {
  const details = (log.details ?? {}) as Record<string, unknown>;
  const toolName = typeof details.tool === 'string' ? details.tool : null;
  const actionType = typeof details.actionType === 'string' ? details.actionType : null;
  const blockedAction = typeof details.blockedAction === 'string' ? details.blockedAction : null;

  let eventLabel = 'EVENT';
  let eventTone: NocTone = 'slate';
  let actor: AuditActor = 'System';

  if (log.eventType === 'tool_call') {
    actor = 'AI';
    if (blockedAction) {
      eventLabel = 'FAILED';
      eventTone = 'rose';
    } else if (toolName === 'propose_action') {
      eventLabel = 'PROPOSED';
      eventTone = 'crimson';
    } else {
      eventLabel = 'TOOL CALL';
      eventTone = 'violet';
    }
  } else if (log.eventType === 'diagnosis') {
    actor = 'AI';
    eventLabel = 'DIAGNOSIS';
    eventTone = 'amber';
  } else if (log.eventType === 'action_approved') {
    actor = 'Admin';
    eventLabel = 'APPROVED';
    eventTone = 'crimson';
  } else if (log.eventType === 'action_rejected') {
    actor = 'Admin';
    eventLabel = 'REJECTED';
    eventTone = 'rose';
  } else if (log.eventType === 'action_executed') {
    const explicitActor =
      details.actor === 'Admin' || details.actor === 'AI' || details.actor === 'System'
        ? (details.actor as AuditActor)
        : null;
    actor = explicitActor ?? 'System';
    const execRes =
      details.executionResult && typeof details.executionResult === 'object'
        ? (details.executionResult as Record<string, unknown>)
        : null;
    if (details.event === 'failed' || execRes?.success === false) {
      eventLabel = 'FAILED';
      eventTone = 'rose';
    } else {
      eventLabel = 'EXECUTED';
      eventTone = 'emerald';
    }
  }

  const actionName =
    actionType ??
    blockedAction ??
    (toolName && toolName !== 'propose_action' ? toolName : null);

  const fallbackUser =
    typeof details.pppoe_username === 'string' ? details.pppoe_username : null;

  const targetPrimary =
    log.customer?.fullName ?? log.customerName ?? options?.systemFallback ?? 'System';
  const targetSecondary =
    log.customer?.pppoeUsername ?? fallbackUser ?? options?.globalFallback ?? 'Global';

  return {
    eventLabel,
    eventTone,
    actor,
    actionName,
    targetPrimary,
    targetSecondary,
  };
}
