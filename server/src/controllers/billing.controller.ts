import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createPackage,
  deletePackage,
  extendInvoiceDueDate,
  generateMonthlyInvoices,
  getBillingSummary,
  listInvoices,
  listPackages,
  manualIsolateCustomer,
  manualRestoreCustomer,
  markInvoicePaid,
  updateCustomerDueDay,
  updatePackage,
  voidInvoice,
} from '../services/billing.service.js';
import { triggerAutoIsolateCheck } from '../services/billing-scheduler.service.js';
import { INVOICE_STATUSES, PAYMENT_METHODS } from '../types/domain.js';
import { sendSuccess } from '../utils/apiResponse.js';

const billingPeriodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const uuidParamSchema = z.object({
  id: z.string().uuid('ID harus berupa UUID yang valid'),
});

const summaryQuerySchema = z.object({
  period: z
    .string()
    .regex(billingPeriodRegex, "Format period harus 'YYYY-MM'")
    .optional(),
});

const listInvoicesQuerySchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  period: z
    .string()
    .regex(billingPeriodRegex, "Format period harus 'YYYY-MM'")
    .optional(),
  customerId: z.string().uuid('customerId harus berupa UUID yang valid').optional(),
  search: z.string().trim().max(120).optional(),
});

const generateInvoicesBodySchema = z
  .object({
    billingPeriod: z
      .string()
      .regex(billingPeriodRegex, "Format billingPeriod harus 'YYYY-MM'")
      .optional(),
    period: z
      .string()
      .regex(billingPeriodRegex, "Format period harus 'YYYY-MM'")
      .optional(),
  })
  .default({});

const payInvoiceBodySchema = z.object({
  amount: z.coerce.number().int().positive('Nominal pembayaran harus lebih dari 0').optional(),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  reference: z.string().trim().max(120, 'Referensi maksimal 120 karakter').optional(),
  note: z.string().trim().max(300, 'Catatan maksimal 300 karakter').optional(),
});

const extendInvoiceBodySchema = z
  .object({
    extendDays: z.coerce
      .number()
      .int('extendDays harus bilangan bulat')
      .min(1, 'Perpanjangan minimal 1 hari')
      .max(90, 'Perpanjangan maksimal 90 hari')
      .optional(),
    newDueDate: z
      .string()
      .regex(isoDateRegex, "Format newDueDate harus 'YYYY-MM-DD'")
      .optional(),
    note: z.string().trim().max(300, 'Catatan perpanjangan maksimal 300 karakter').optional(),
  })
  .refine((val) => val.extendDays !== undefined || val.newDueDate !== undefined, {
    message: 'Wajib mengisi extendDays atau newDueDate',
  });

const voidInvoiceBodySchema = z
  .object({
    reason: z.string().trim().max(300, 'Alasan pembatalan maksimal 300 karakter').optional(),
  })
  .default({});

const createPackageBodySchema = z.object({
  name: z.string().trim().min(2, 'Nama paket minimal 2 karakter').max(100),
  mikrotikProfile: z.string().trim().min(2, 'Nama profil MikroTik minimal 2 karakter').max(100),
  speedMbps: z.coerce.number().int().positive('Kecepatan paket harus lebih dari 0 Mbps'),
  monthlyPrice: z.coerce.number().int().min(0, 'Harga bulanan tidak boleh negatif'),
  isActive: z.boolean().optional().default(true),
});

const updatePackageBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    mikrotikProfile: z.string().trim().min(2).max(100).optional(),
    speedMbps: z.coerce.number().int().positive().optional(),
    monthlyPrice: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Minimal satu field harus diisi untuk pembaruan paket billing',
  });

const updateDueDayBodySchema = z
  .object({
    billingDueDay: z.coerce
      .number()
      .int('billingDueDay harus bilangan bulat')
      .min(1, 'Tanggal jatuh tempo minimal 1')
      .max(28, 'Tanggal jatuh tempo maksimal 28')
      .optional(),
    dueDay: z.coerce
      .number()
      .int('dueDay harus bilangan bulat')
      .min(1, 'Tanggal jatuh tempo minimal 1')
      .max(28, 'Tanggal jatuh tempo maksimal 28')
      .optional(),
  })
  .refine((val) => val.billingDueDay !== undefined || val.dueDay !== undefined, {
    message: 'Wajib menyertakan billingDueDay atau dueDay (1-28)',
  });

const manualCustomerActionBodySchema = z
  .object({
    reason: z.string().trim().max(300, 'Alasan maksimal 300 karakter').optional(),
  })
  .default({});

function getActorLabel(req: Request): string {
  return req.user?.username ?? req.user?.name ?? 'admin';
}

export async function getSummary(req: Request, res: Response) {
  const query = summaryQuerySchema.parse(req.query);
  const data = await getBillingSummary(query.period);
  return sendSuccess(res, data);
}

export async function getInvoices(req: Request, res: Response) {
  const query = listInvoicesQuerySchema.parse(req.query);
  const data = await listInvoices(query);
  return sendSuccess(res, data);
}

export async function postGenerateInvoices(req: Request, res: Response) {
  const body = generateInvoicesBodySchema.parse(req.body ?? {});
  const period = body.billingPeriod ?? body.period;
  const data = await generateMonthlyInvoices(period, getActorLabel(req));
  return sendSuccess(res, data, 201);
}

export async function postPayInvoice(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = payInvoiceBodySchema.parse(req.body ?? {});
  const data = await markInvoicePaid(id, {
    amount: body.amount,
    method: body.method,
    reference: body.reference,
    note: body.note,
    actor: getActorLabel(req),
  });
  return sendSuccess(res, data);
}

export async function postExtendInvoice(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = extendInvoiceBodySchema.parse(req.body ?? {});
  const data = await extendInvoiceDueDate(id, {
    extendDays: body.extendDays,
    newDueDate: body.newDueDate,
    note: body.note,
    actor: getActorLabel(req),
  });
  return sendSuccess(res, data);
}

export async function postVoidInvoice(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = voidInvoiceBodySchema.parse(req.body ?? {});
  const data = await voidInvoice(id, {
    reason: body.reason,
    actor: getActorLabel(req),
  });
  return sendSuccess(res, data);
}

export async function getBillingPackages(_req: Request, res: Response) {
  const data = await listPackages();
  return sendSuccess(res, data);
}

export async function postBillingPackage(req: Request, res: Response) {
  const body = createPackageBodySchema.parse(req.body);
  const data = await createPackage(body);
  return sendSuccess(res, data, 201);
}

export async function patchBillingPackage(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = updatePackageBodySchema.parse(req.body);
  const data = await updatePackage(id, body);
  return sendSuccess(res, data);
}

export async function deleteBillingPackage(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const data = await deletePackage(id);
  return sendSuccess(res, data);
}

export async function patchCustomerDueDay(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = updateDueDayBodySchema.parse(req.body ?? {});
  const dueDay = body.billingDueDay ?? body.dueDay!;
  const data = await updateCustomerDueDay(id, dueDay, getActorLabel(req));
  return sendSuccess(res, data);
}

export async function postManualIsolateCustomer(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = manualCustomerActionBodySchema.parse(req.body ?? {});
  const data = await manualIsolateCustomer(id, {
    reason: body.reason,
    actor: getActorLabel(req),
  });
  return sendSuccess(res, data);
}

export async function postManualRestoreCustomer(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = manualCustomerActionBodySchema.parse(req.body ?? {});
  const data = await manualRestoreCustomer(id, {
    reason: body.reason,
    actor: getActorLabel(req),
  });
  return sendSuccess(res, data);
}

export async function postRunAutoIsolate(req: Request, res: Response) {
  const data = await triggerAutoIsolateCheck(getActorLabel(req));
  return sendSuccess(res, data);
}
