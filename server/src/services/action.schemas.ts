import { z } from 'zod';
import { PAYMENT_METHODS, type ActionType } from '../types/domain.js';
import { isValidDateString } from './billing/billing.helpers.js';

export const BILLING_PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalNoteSchema = z
  .string()
  .trim()
  .max(300, 'Catatan maksimal 300 karakter')
  .nullable()
  .optional();

export const openIsolationInputSchema = z.object({
  note: optionalNoteSchema,
});

export const openIsolationPayloadSchema = z.object({
  note: optionalNoteSchema,
  has_unpaid_invoices: z.boolean().optional(),
  unpaid_invoice_count: z.number().int().min(0).optional(),
  total_unpaid_amount: z.number().int().min(0).optional(),
  billing_warning: z.string().nullable().optional(),
});

export const isolateCustomerPayloadSchema = z.object({
  note: optionalNoteSchema,
});

export const extendDueDateInputSchema = z
  .object({
    invoice_id: z.string().uuid('invoice_id harus berupa UUID valid').optional(),
    invoice_number: z
      .string()
      .trim()
      .min(1, 'invoice_number tidak boleh kosong')
      .max(64, 'invoice_number maksimal 64 karakter')
      .optional(),
    extra_days: z.coerce
      .number()
      .int('extra_days harus berupa bilangan bulat')
      .min(1, 'Perpanjangan jatuh tempo minimal 1 hari')
      .max(90, 'Perpanjangan jatuh tempo maksimal 90 hari'),
    note: optionalNoteSchema,
  })
  .refine((val) => Boolean(val.invoice_id || val.invoice_number), {
    message: 'Wajib menyertakan invoice_id atau invoice_number',
  });

export const extendDueDatePayloadSchema = z.object({
  invoice_id: z.string().uuid('invoice_id harus berupa UUID valid'),
  invoice_number: z.string().trim().min(1).max(64).optional(),
  billing_period: z.string().regex(BILLING_PERIOD_REGEX).optional(),
  current_due_date: z.string().regex(ISO_DATE_REGEX).optional(),
  extra_days: z.coerce
    .number()
    .int('extra_days harus berupa bilangan bulat')
    .min(1, 'Perpanjangan jatuh tempo minimal 1 hari')
    .max(90, 'Perpanjangan jatuh tempo maksimal 90 hari'),
  note: optionalNoteSchema,
});

export const createSingleInvoiceInputSchema = z.object({
  billing_period: z
    .string()
    .trim()
    .regex(BILLING_PERIOD_REGEX, "Format billing_period harus 'YYYY-MM'")
    .optional(),
  amount: z.coerce
    .number()
    .int('Nominal tagihan harus berupa bilangan bulat')
    .min(0, 'Nominal tagihan minimal 0')
    .optional(),
  due_date: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, "Format due_date harus 'YYYY-MM-DD'")
    .refine((val) => isValidDateString(val), 'due_date bukan tanggal kalender yang valid')
    .optional(),
  note: optionalNoteSchema,
});

export const createSingleInvoicePayloadSchema = z.object({
  billing_period: z
    .string()
    .trim()
    .regex(BILLING_PERIOD_REGEX, "Format billing_period harus 'YYYY-MM'"),
  amount: z.coerce
    .number()
    .int('Nominal tagihan harus berupa bilangan bulat')
    .min(0, 'Nominal tagihan minimal 0')
    .optional(),
  resolved_amount: z.coerce.number().int().min(0).optional(),
  due_date: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, "Format due_date harus 'YYYY-MM-DD'")
    .refine((val) => isValidDateString(val), 'due_date bukan tanggal kalender yang valid')
    .optional(),
  resolved_due_date: z.string().regex(ISO_DATE_REGEX).optional(),
  package_name: z.string().optional(),
  note: optionalNoteSchema,
});

export const payInvoiceInputSchema = z
  .object({
    invoice_id: z.string().uuid('invoice_id harus berupa UUID valid').optional(),
    invoice_number: z
      .string()
      .trim()
      .min(1, 'invoice_number tidak boleh kosong')
      .max(64, 'invoice_number maksimal 64 karakter')
      .optional(),
    method: z.enum(PAYMENT_METHODS).default('cash'),
    amount: z.coerce
      .number()
      .int('Nominal pembayaran harus berupa bilangan bulat')
      .min(0, 'Nominal pembayaran minimal 0')
      .optional(),
    reference: z
      .string()
      .trim()
      .max(120, 'Referensi maksimal 120 karakter')
      .nullable()
      .optional(),
    note: optionalNoteSchema,
  })
  .refine((val) => Boolean(val.invoice_id || val.invoice_number), {
    message: 'Wajib menyertakan invoice_id atau invoice_number',
  });

export const payInvoicePayloadSchema = z.object({
  invoice_id: z.string().uuid('invoice_id harus berupa UUID valid'),
  invoice_number: z.string().trim().min(1).max(64).optional(),
  billing_period: z.string().regex(BILLING_PERIOD_REGEX).optional(),
  amount: z.coerce
    .number()
    .int('Nominal pembayaran harus berupa bilangan bulat')
    .min(0, 'Nominal pembayaran minimal 0')
    .optional(),
  method: z.enum(PAYMENT_METHODS),
  reference: z
    .string()
    .trim()
    .max(120, 'Referensi maksimal 120 karakter')
    .nullable()
    .optional(),
  note: optionalNoteSchema,
});

export const boostBandwidthPayloadSchema = z
  .object({
    boost_mbps: z.coerce.number().positive().optional(),
    duration_minutes: z.coerce.number().int().positive().optional(),
  })
  .passthrough();

export const createTicketPayloadSchema = z
  .object({
    priority: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
  })
  .passthrough();

export const emptyObjectPayloadSchema = z.record(z.string(), z.unknown()).default({});

export const executionPayloadSchemas: Record<ActionType, z.ZodTypeAny> = {
  kick_pppoe: emptyObjectPayloadSchema,
  reboot_ont: emptyObjectPayloadSchema,
  open_isolation: openIsolationPayloadSchema,
  boost_bandwidth: boostBandwidthPayloadSchema,
  create_ticket: createTicketPayloadSchema,
  isolate_customer: isolateCustomerPayloadSchema,
  extend_due_date: extendDueDatePayloadSchema,
  create_single_invoice: createSingleInvoicePayloadSchema,
  pay_invoice: payInvoicePayloadSchema,
};

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
}
