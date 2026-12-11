import type { BillingStatus } from './netops';

export type InvoiceStatus = 'unpaid' | 'paid' | 'overdue' | 'void';
export type PaymentMethod = 'cash' | 'transfer' | 'qris' | 'other';

export interface BillingPackage {
  id: string;
  name: string;
  mikrotikProfile: string;
  speedMbps: number;
  monthlyPrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  recordedBy: string;
  paidAt: string;
}

export interface InvoiceCustomerInfo {
  id: string;
  fullName: string;
  pppoeUsername: string;
  phone: string;
  billingStatus: BillingStatus;
  billingDueDay: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  packageName: string;
  billingPeriod: string;
  amount: number;
  originalDueDate: string;
  dueDate: string;
  extensionDays: number;
  extensionNote: string | null;
  status: InvoiceStatus;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: InvoiceCustomerInfo;
  payments: PaymentRecord[];
}

export interface BillingSummary {
  period: string | null;
  totalInvoices: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  totalOutstandingAmount: number;
  paidCount: number;
  unpaidCount: number;
  overdueCount: number;
  voidCount: number;
  isolatedCustomersCount: number;
  totalCustomersCount: number;
}

export interface InvoiceListFilters {
  status?: InvoiceStatus;
  period?: string;
  customerId?: string;
  search?: string;
}

export interface GenerateInvoicesPayload {
  billingPeriod?: string;
  period?: string;
}

export interface GenerateInvoicesResult {
  billingPeriod: string;
  createdCount: number;
  skippedCount: number;
  fallbackCount: number;
  totalAmount: number;
  warnings: string[];
}

export interface PayInvoicePayload {
  amount?: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
}

export interface PayInvoiceResult {
  invoice: Omit<Invoice, 'customer' | 'payments'>;
  payment: PaymentRecord;
  autoRestored: boolean;
  customerBillingStatus: BillingStatus;
}

export interface ExtendInvoicePayload {
  extendDays?: number;
  newDueDate?: string;
  note?: string;
}

export interface ExtendInvoiceResult {
  invoice: Omit<Invoice, 'customer' | 'payments'>;
  previousDueDate: string;
  newDueDate: string;
  addedDays: number;
  autoRestored: boolean;
  customerBillingStatus: BillingStatus;
}

export interface VoidInvoicePayload {
  reason?: string;
}

export interface CreateBillingPackagePayload {
  name: string;
  mikrotikProfile: string;
  speedMbps: number;
  monthlyPrice: number;
  isActive?: boolean;
}

export interface UpdateBillingPackagePayload {
  name?: string;
  mikrotikProfile?: string;
  speedMbps?: number;
  monthlyPrice?: number;
  isActive?: boolean;
}

export interface ManualCustomerActionPayload {
  reason?: string;
}

export interface ManualIsolateResult {
  customerId: string;
  fullName: string;
  billingStatus: BillingStatus;
  mode: 'SIMULATION' | 'LIVE';
  message: string;
}

export interface ManualRestoreResult {
  customerId: string;
  fullName: string;
  billingStatus: BillingStatus;
  restoredProfile: string;
  mode: 'SIMULATION' | 'LIVE';
  message: string;
}

export interface RunAutoIsolateResult {
  checkedAt: string;
  referenceDate: string;
  markedOverdueCount: number;
  isolatedCount: number;
  alreadyIsolatedCount: number;
  failedCount: number;
  isolatedCustomerIds: string[];
  errors: Array<{ customerId: string; fullName: string; error: string }>;
}

export interface UpdateDueDayResult {
  id: string;
  fullName: string;
  billingDueDay: number;
}
