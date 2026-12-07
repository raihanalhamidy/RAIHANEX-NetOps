import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createCustomer,
  getCustomerDetail,
  listCustomersWithState,
  listPackages,
  updateCustomer,
} from '../services/customer.service.js';
import {
  executeManualCustomerAction,
  MANUAL_ACTION_TYPES,
} from '../services/manual-action.service.js';
import { applyCustomerScenario } from '../services/simulator.service.js';
import { BILLING_STATUSES, SCENARIO_TAGS } from '../types/domain.js';
import { sendSuccess } from '../utils/apiResponse.js';

const uuidParamSchema = z.object({
  id: z.string().uuid('ID harus berupa UUID yang valid'),
});

const simulatorParamSchema = z.object({
  customerId: z.string().uuid('customerId harus berupa UUID yang valid'),
});

const listCustomersQuerySchema = z.object({
  search: z.string().optional(),
  scenario: z.enum(SCENARIO_TAGS).optional(),
  billingStatus: z.enum(BILLING_STATUSES).optional(),
});

const createCustomerBodySchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter'),
  phone: z.string().trim().min(6, 'Nomor telepon tidak valid'),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter'),
  packageId: z.string().uuid('packageId harus berupa UUID'),
  pppoeUsername: z.string().trim().min(3, 'PPPoE username minimal 3 karakter'),
  ontSn: z.string().trim().min(6, 'SN ONT minimal 6 karakter'),
  billingStatus: z.enum(BILLING_STATUSES).optional().default('paid'),
});

const updateCustomerBodySchema = z
  .object({
    fullName: z.string().trim().min(2).optional(),
    phone: z.string().trim().min(6).optional(),
    address: z.string().trim().min(5).optional(),
    packageId: z.string().uuid().optional(),
    pppoeUsername: z.string().trim().min(3).optional(),
    ontSn: z.string().trim().min(6).optional(),
    billingStatus: z.enum(BILLING_STATUSES).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Minimal satu field harus diisi untuk pembaruan',
  });

const scenarioBodySchema = z.object({
  scenario: z.enum(SCENARIO_TAGS),
});

const executeActionBodySchema = z.object({
  actionType: z.enum(MANUAL_ACTION_TYPES),
  reason: z.string().trim().max(300, 'Alasan maksimal 300 karakter').optional(),
});

export async function getPackages(_req: Request, res: Response) {
  const data = await listPackages();
  return sendSuccess(res, data);
}

export async function getCustomers(req: Request, res: Response) {
  const query = listCustomersQuerySchema.parse(req.query);
  const data = await listCustomersWithState(query);
  return sendSuccess(res, data);
}

export async function getCustomerById(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const data = await getCustomerDetail(id);
  return sendSuccess(res, data);
}

export async function postCustomer(req: Request, res: Response) {
  const body = createCustomerBodySchema.parse(req.body);
  const data = await createCustomer(body);
  return sendSuccess(res, data, 201);
}

export async function patchCustomer(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = updateCustomerBodySchema.parse(req.body);
  const data = await updateCustomer(id, body);
  return sendSuccess(res, data);
}

export async function patchSimulatorScenario(req: Request, res: Response) {
  const { customerId } = simulatorParamSchema.parse(req.params);
  const { scenario } = scenarioBodySchema.parse(req.body);
  const data = await applyCustomerScenario(customerId, scenario);
  return sendSuccess(res, data);
}

export async function postExecuteCustomerAction(req: Request, res: Response) {
  const { id } = uuidParamSchema.parse(req.params);
  const body = executeActionBodySchema.parse(req.body);
  const actor = req.user?.username ?? req.user?.name;
  const data = await executeManualCustomerAction({
    customerId: id,
    actionType: body.actionType,
    reason: body.reason,
    actor,
  });
  return sendSuccess(res, data);
}
