import type { BadgeVariant } from '@/components/ui/Badge';
import type { Translator } from '@/contexts/I18nContext';
import type { TranslationKey } from '@/locales/id';
import {
  ACTION_LABEL_KEYS,
  type ActionStatus,
  type ActionType,
  type ToolInvocationItem,
} from '@/types/netops';

export const ACTION_BADGE_VARIANT: Record<ActionType, BadgeVariant> = {
  kick_pppoe: 'crimson',
  reboot_ont: 'amber',
  open_isolation: 'emerald',
  boost_bandwidth: 'crimson',
  create_ticket: 'rose',
  isolate_customer: 'violet',
  extend_due_date: 'amber',
  create_single_invoice: 'crimson',
  pay_invoice: 'emerald',
};

const PAYMENT_METHOD_KEYS: Record<string, TranslationKey> = {
  cash: 'copilot.action.method.cash',
  transfer: 'copilot.action.method.transfer',
  qris: 'copilot.action.method.qris',
  other: 'copilot.action.method.other',
};

export interface ActionPayloadField {
  label: string;
  value: string;
  mono?: boolean;
  fullWidth?: boolean;
}

export interface ActionPresentation {
  label: string;
  variant: BadgeVariant;
  fields: ActionPayloadField[];
  warning: string | null;
}

export interface ActionPresentationHelpers {
  t: Translator;
  formatCurrency: (amount: number) => string;
}

export interface ProposedActionSnapshot {
  actionRequestId: string;
  actionType: ActionType;
  customerName: string;
  reason: string;
  status: ActionStatus;
  payload: Record<string, unknown>;
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function readString(obj: Record<string, unknown>, key: string): string | null {
  const val = obj[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function readNumber(obj: Record<string, unknown>, key: string): number | null {
  const val = obj[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function isActionType(value: unknown): value is ActionType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACTION_LABEL_KEYS, value);
}

function isActionStatus(value: unknown): value is ActionStatus {
  return (
    value === 'pending' ||
    value === 'approved' ||
    value === 'rejected' ||
    value === 'executed' ||
    value === 'failed'
  );
}

export function getActionPresentation(
  actionType: ActionType,
  rawPayload: Record<string, unknown> | null | undefined,
  { t, formatCurrency }: ActionPresentationHelpers
): ActionPresentation {
  const payload = asRecord(rawPayload);
  const fields: ActionPayloadField[] = [];
  let warning: string | null = null;

  if (actionType === 'open_isolation') {
    const hasUnpaid = payload.has_unpaid_invoices === true;
    const unpaidCount = readNumber(payload, 'unpaid_invoice_count');
    const totalUnpaid = readNumber(payload, 'total_unpaid_amount');
    const warningText = readString(payload, 'billing_warning');

    if (hasUnpaid) {
      warning =
        warningText ??
        t('copilot.action.unpaidWarningFallback', { count: unpaidCount ?? 0 });
      if (unpaidCount !== null) {
        fields.push({
          label: t('copilot.action.field.activeInvoices'),
          value: t('copilot.action.value.invoiceCount', { count: unpaidCount }),
          mono: true,
        });
      }
      if (totalUnpaid !== null) {
        fields.push({
          label: t('copilot.action.field.totalArrears'),
          value: formatCurrency(totalUnpaid),
          mono: true,
        });
      }
    }
    const note = readString(payload, 'note');
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  } else if (actionType === 'isolate_customer') {
    const note = readString(payload, 'note');
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  } else if (actionType === 'extend_due_date') {
    const invNo = readString(payload, 'invoice_number');
    const period = readString(payload, 'billing_period');
    const currentDue = readString(payload, 'current_due_date');
    const extraDays = readNumber(payload, 'extra_days');
    const note = readString(payload, 'note');

    if (invNo) fields.push({ label: t('copilot.action.field.invoice'), value: invNo, mono: true });
    if (period) fields.push({ label: t('copilot.action.field.period'), value: period, mono: true });
    if (currentDue) {
      fields.push({ label: t('copilot.action.field.currentDue'), value: currentDue, mono: true });
    }
    if (extraDays !== null) {
      fields.push({
        label: t('copilot.action.field.extension'),
        value: t('copilot.action.value.extraDays', { days: extraDays }),
        mono: true,
      });
    }
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  } else if (actionType === 'create_single_invoice') {
    const period = readString(payload, 'billing_period');
    const pkgName = readString(payload, 'package_name');
    const overrideAmount = readNumber(payload, 'amount');
    const resolvedAmount = readNumber(payload, 'resolved_amount') ?? overrideAmount;
    const overrideDue = readString(payload, 'due_date');
    const resolvedDue = readString(payload, 'resolved_due_date') ?? overrideDue;
    const note = readString(payload, 'note');

    if (period) fields.push({ label: t('copilot.action.field.period'), value: period, mono: true });
    if (pkgName) fields.push({ label: t('copilot.action.field.package'), value: pkgName });
    if (resolvedAmount !== null) {
      const overrideSuffix = overrideAmount !== null ? t('copilot.action.value.overrideSuffix') : '';
      fields.push({
        label: t('copilot.action.field.amount'),
        value: `${formatCurrency(resolvedAmount)}${overrideSuffix}`,
        mono: true,
      });
    }
    if (resolvedDue) {
      const overrideSuffix = overrideDue ? t('copilot.action.value.overrideSuffix') : '';
      fields.push({
        label: t('copilot.action.field.dueDate'),
        value: `${resolvedDue}${overrideSuffix}`,
        mono: true,
      });
    }
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  } else if (actionType === 'pay_invoice') {
    const invNo = readString(payload, 'invoice_number');
    const period = readString(payload, 'billing_period');
    const amount = readNumber(payload, 'amount');
    const method = readString(payload, 'method');
    const reference = readString(payload, 'reference');
    const note = readString(payload, 'note');

    if (invNo) fields.push({ label: t('copilot.action.field.invoice'), value: invNo, mono: true });
    if (period) fields.push({ label: t('copilot.action.field.period'), value: period, mono: true });
    if (amount !== null) {
      fields.push({
        label: t('copilot.action.field.amount'),
        value: formatCurrency(amount),
        mono: true,
      });
    }
    if (method) {
      const methodKey = PAYMENT_METHOD_KEYS[method];
      fields.push({
        label: t('copilot.action.field.method'),
        value: methodKey ? t(methodKey) : method,
      });
    }
    if (reference) {
      fields.push({ label: t('copilot.action.field.reference'), value: reference, mono: true });
    }
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  } else if (actionType === 'boost_bandwidth') {
    const boostMbps = readNumber(payload, 'boost_mbps');
    const durationMin = readNumber(payload, 'duration_minutes');
    if (boostMbps !== null) {
      fields.push({
        label: t('copilot.action.field.targetSpeed'),
        value: `${boostMbps} Mbps`,
        mono: true,
      });
    }
    if (durationMin !== null) {
      fields.push({
        label: t('copilot.action.field.duration'),
        value: t('copilot.action.value.durationMinutes', { minutes: durationMin }),
        mono: true,
      });
    }
  } else if (actionType === 'create_ticket') {
    const priority = readString(payload, 'priority');
    const title = readString(payload, 'title');
    const description = readString(payload, 'description');
    if (priority) {
      fields.push({
        label: t('copilot.action.field.priority'),
        value: priority.toUpperCase(),
        mono: true,
      });
    }
    if (title) {
      fields.push({ label: t('copilot.action.field.title'), value: title, fullWidth: true });
    }
    if (description) {
      fields.push({
        label: t('copilot.action.field.description'),
        value: description,
        fullWidth: true,
      });
    }
  } else {
    const note = readString(payload, 'note');
    if (note) fields.push({ label: t('copilot.action.field.note'), value: note, fullWidth: true });
  }

  return {
    label: t(ACTION_LABEL_KEYS[actionType]),
    variant: ACTION_BADGE_VARIANT[actionType],
    fields,
    warning,
  };
}

export function extractProposedActionsFromTools(
  invocations: ToolInvocationItem[],
  fallbackCustomerName = 'Pelanggan'
): ProposedActionSnapshot[] {
  const results: ProposedActionSnapshot[] = [];
  const seen = new Set<string>();

  for (const inv of invocations) {
    if (inv.toolName !== 'propose_action') continue;
    const output = asRecord(inv.output);
    if (output.proposed !== true) continue;

    const actionRequestId = readString(output, 'action_request_id');
    if (!actionRequestId || seen.has(actionRequestId)) continue;

    const input = asRecord(inv.input);
    const rawActionType = output.action_type ?? input.action_type;
    if (!isActionType(rawActionType)) continue;

    seen.add(actionRequestId);
    const rawPayload = asRecord(output.payload ?? input.payload);

    results.push({
      actionRequestId,
      actionType: rawActionType,
      customerName: readString(output, 'customer_name') ?? fallbackCustomerName,
      reason: readString(output, 'reason') ?? readString(input, 'reason') ?? '',
      status: isActionStatus(output.status) ? output.status : 'pending',
      payload: rawPayload,
    });
  }

  return results;
}
