import type { NocTone } from '@/config/noc-thresholds';
import type { TranslationKey } from '@/locales/id';
import type {
  BillingPackage,
  CreateSingleInvoicePayload,
  InvoiceStatus,
  PaymentMethod,
} from '@/types/billing';
import type { CustomerItem } from '@/types/netops';

export const INVOICE_STATUS_TONE: Record<InvoiceStatus, NocTone> = {
  paid: 'emerald',
  unpaid: 'amber',
  overdue: 'rose',
  void: 'slate',
};

export const INVOICE_STATUS_KEY: Record<InvoiceStatus, TranslationKey> = {
  paid: 'billing.status.paid',
  unpaid: 'billing.status.unpaid',
  overdue: 'billing.status.overdue',
  void: 'billing.status.void',
};

export const PAYMENT_METHOD_OPTIONS: Array<{
  value: PaymentMethod;
  labelKey: TranslationKey;
}> = [
  { value: 'cash', labelKey: 'billing.method.cash' },
  { value: 'transfer', labelKey: 'billing.method.transfer' },
  { value: 'qris', labelKey: 'billing.method.qris' },
  { value: 'other', labelKey: 'billing.method.other' },
];

export function getCurrentBillingPeriod(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getBillingPeriodOptions(now = new Date()): string[] {
  const options: string[] = [];
  for (let offset = 1; offset >= -11; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    options.push(`${year}-${month}`);
  }
  return options;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function computeDefaultDueDate(period: string, dueDay?: number): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period.trim());
  if (!match) return '';
  const safeDay =
    typeof dueDay === 'number' && Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 28
      ? dueDay
      : 10;
  return `${match[1]}-${match[2]}-${String(safeDay).padStart(2, '0')}`;
}

export function resolveDefaultInvoiceAmount(
  customer: Pick<CustomerItem, 'package'>,
  billingPackages?: BillingPackage[]
): number {
  const active = (billingPackages ?? []).filter((pkg) => pkg.isActive);
  const lowerName = customer.package.name.trim().toLowerCase();
  const exactMatch = active.find(
    (pkg) =>
      pkg.mikrotikProfile.trim().toLowerCase() === lowerName ||
      pkg.name.trim().toLowerCase() === lowerName
  );
  const matched =
    exactMatch ?? active.find((pkg) => pkg.speedMbps === customer.package.speedMbps);
  if (matched) return matched.monthlyPrice;
  return customer.package.price > 0 ? customer.package.price : 150_000;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function buildSingleInvoicePayload(input: {
  customerId: string;
  billingPeriod: string;
  amountInput: string;
  dueDate: string;
  note: string;
}): { payload?: CreateSingleInvoicePayload; errorKey?: TranslationKey } {
  const customerId = input.customerId.trim();
  if (!customerId) return { errorKey: 'billing.single.customerError' };

  const trimmedAmount = input.amountInput.trim();
  let amount: number | undefined;
  if (trimmedAmount !== '') {
    const num = Number(trimmedAmount);
    if (!Number.isInteger(num) || num < 0) {
      return { errorKey: 'billing.single.amountError' };
    }
    amount = num;
  }

  const trimmedDue = input.dueDate.trim();
  if (trimmedDue !== '' && !ISO_DATE_RE.test(trimmedDue)) {
    return { errorKey: 'billing.single.dueDateError' };
  }

  return {
    payload: {
      customerId,
      billingPeriod: input.billingPeriod,
      ...(amount !== undefined ? { amount } : {}),
      ...(trimmedDue !== '' ? { dueDate: trimmedDue } : {}),
      ...(input.note.trim() ? { note: input.note.trim() } : {}),
    },
  };
}
