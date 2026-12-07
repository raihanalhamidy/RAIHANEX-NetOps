import type { NocTone } from '@/config/noc-thresholds';
import type { TranslationKey } from '@/locales/id';
import type { InvoiceStatus, PaymentMethod } from '@/types/billing';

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
