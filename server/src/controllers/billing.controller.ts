import type { Request, Response } from 'express';
import {
  createPackage,
  createSingleInvoice,
  deletePackage,
  extendInvoiceDueDate,
  generateMonthlyInvoices,
  getBillingSettings,
  getBillingSummary,
  listInvoices,
  listPackages,
  manualIsolateCustomer,
  manualRestoreCustomer,
  markInvoicePaid,
  updateBillingSettings,
  updateCustomerDueDay,
  updatePackage,
  voidInvoice,
} from '../services/billing.service.js';
import {
  getBillingSchedulerStatus,
  triggerAutoIsolateCheck,
} from '../services/billing-scheduler.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  createPackageBodySchema,
  createSingleInvoiceBodySchema,
  extendInvoiceBodySchema,
  generateInvoicesBodySchema,
  listInvoicesQuerySchema,
  manualCustomerActionBodySchema,
  payInvoiceBodySchema,
  summaryQuerySchema,
  updateBillingSettingsBodySchema,
  updateDueDayBodySchema,
  updatePackageBodySchema,
  uuidParamSchema,
  voidInvoiceBodySchema,
} from './billing.schemas.js';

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

export async function postCreateSingleInvoice(req: Request, res: Response) {
  const body = createSingleInvoiceBodySchema.parse(req.body ?? {});
  const data = await createSingleInvoice({
    ...body,
    actor: getActorLabel(req),
  });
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

export async function getBillingSettingsController(_req: Request, res: Response) {
  const data = await getBillingSettings();
  return sendSuccess(res, data);
}

export async function patchBillingSettingsController(req: Request, res: Response) {
  const body = updateBillingSettingsBodySchema.parse(req.body ?? {});
  const data = await updateBillingSettings(body, getActorLabel(req));
  return sendSuccess(res, data);
}

export async function getBillingSchedulerStatusController(_req: Request, res: Response) {
  const data = await getBillingSchedulerStatus();
  return sendSuccess(res, data);
}
