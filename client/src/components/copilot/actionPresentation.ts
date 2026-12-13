import type { BadgeVariant } from '@/components/ui/Badge';
import {
  ACTION_LABELS,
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

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
  other: 'Lainnya',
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

export interface ProposedActionSnapshot {
  actionRequestId: string;
  actionType: ActionType;
  customerName: string;
  reason: string;
  status: ActionStatus;
  payload: Record<string, unknown>;
}

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp0';
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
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
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACTION_LABELS, value);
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
  rawPayload?: Record<string, unknown> | null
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
        `Pelanggan masih memiliki ${unpaidCount ?? 0} tagihan belum lunas.`;
      if (unpaidCount !== null) {
        fields.push({ label: 'Tagihan Aktif', value: `${unpaidCount} invoice`, mono: true });
      }
      if (totalUnpaid !== null) {
        fields.push({ label: 'Total Tunggakan', value: formatRupiah(totalUnpaid), mono: true });
      }
    }
    const note = readString(payload, 'note');
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  } else if (actionType === 'isolate_customer') {
    const note = readString(payload, 'note');
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  } else if (actionType === 'extend_due_date') {
    const invNo = readString(payload, 'invoice_number');
    const period = readString(payload, 'billing_period');
    const currentDue = readString(payload, 'current_due_date');
    const extraDays = readNumber(payload, 'extra_days');
    const note = readString(payload, 'note');

    if (invNo) fields.push({ label: 'Invoice', value: invNo, mono: true });
    if (period) fields.push({ label: 'Periode', value: period, mono: true });
    if (currentDue) fields.push({ label: 'Tempo Saat Ini', value: currentDue, mono: true });
    if (extraDays !== null) {
      fields.push({ label: 'Perpanjangan', value: `+${extraDays} hari`, mono: true });
    }
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  } else if (actionType === 'create_single_invoice') {
    const period = readString(payload, 'billing_period');
    const pkgName = readString(payload, 'package_name');
    const overrideAmount = readNumber(payload, 'amount');
    const resolvedAmount = readNumber(payload, 'resolved_amount') ?? overrideAmount;
    const overrideDue = readString(payload, 'due_date');
    const resolvedDue = readString(payload, 'resolved_due_date') ?? overrideDue;
    const note = readString(payload, 'note');

    if (period) fields.push({ label: 'Periode', value: period, mono: true });
    if (pkgName) fields.push({ label: 'Paket', value: pkgName });
    if (resolvedAmount !== null) {
      fields.push({
        label: 'Nominal',
        value: `${formatRupiah(resolvedAmount)}${overrideAmount !== null ? ' (Override)' : ''}`,
        mono: true,
      });
    }
    if (resolvedDue) {
      fields.push({
        label: 'Jatuh Tempo',
        value: `${resolvedDue}${overrideDue ? ' (Override)' : ''}`,
        mono: true,
      });
    }
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  } else if (actionType === 'pay_invoice') {
    const invNo = readString(payload, 'invoice_number');
    const period = readString(payload, 'billing_period');
    const amount = readNumber(payload, 'amount');
    const method = readString(payload, 'method');
    const reference = readString(payload, 'reference');
    const note = readString(payload, 'note');

    if (invNo) fields.push({ label: 'Invoice', value: invNo, mono: true });
    if (period) fields.push({ label: 'Periode', value: period, mono: true });
    if (amount !== null) fields.push({ label: 'Nominal', value: formatRupiah(amount), mono: true });
    if (method) {
      fields.push({ label: 'Metode', value: PAYMENT_METHOD_LABELS[method] ?? method });
    }
    if (reference) fields.push({ label: 'Referensi', value: reference, mono: true });
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  } else if (actionType === 'boost_bandwidth') {
    const boostMbps = readNumber(payload, 'boost_mbps');
    const durationMin = readNumber(payload, 'duration_minutes');
    if (boostMbps !== null) {
      fields.push({ label: 'Target Speed', value: `${boostMbps} Mbps`, mono: true });
    }
    if (durationMin !== null) {
      fields.push({ label: 'Durasi', value: `${durationMin} menit`, mono: true });
    }
  } else if (actionType === 'create_ticket') {
    const priority = readString(payload, 'priority');
    const title = readString(payload, 'title');
    const description = readString(payload, 'description');
    if (priority) fields.push({ label: 'Prioritas', value: priority.toUpperCase(), mono: true });
    if (title) fields.push({ label: 'Judul', value: title, fullWidth: true });
    if (description) fields.push({ label: 'Deskripsi', value: description, fullWidth: true });
  } else {
    const note = readString(payload, 'note');
    if (note) fields.push({ label: 'Catatan', value: note, fullWidth: true });
  }

  return {
    label: ACTION_LABELS[actionType],
    variant: ACTION_BADGE_VARIANT[actionType],
    fields,
    warning,
  };
}

export function extractProposedActionsFromTools(
  invocations: ToolInvocationItem[]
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
      customerName: readString(output, 'customer_name') ?? 'Pelanggan',
      reason: readString(output, 'reason') ?? readString(input, 'reason') ?? '',
      status: isActionStatus(output.status) ? output.status : 'pending',
      payload: rawPayload,
    });
  }

  return results;
}
