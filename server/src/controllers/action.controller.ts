import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  approveActionRequest,
  listActionRequests,
  rejectActionRequest,
} from '../services/action.service.js';
import { ACTION_STATUSES } from '../types/domain.js';
import { sendSuccess } from '../utils/apiResponse.js';

const actionParamSchema = z.object({
  id: z.string().uuid('ID aksi harus berupa UUID'),
});

const listActionsQuerySchema = z.object({
  status: z.enum(ACTION_STATUSES).optional(),
});

const decisionBodySchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .optional()
  .default({});

export async function getActions(req: Request, res: Response) {
  const query = listActionsQuerySchema.parse(req.query);
  const data = await listActionRequests(query.status);
  return sendSuccess(res, data);
}

export async function postApproveAction(req: Request, res: Response) {
  const { id } = actionParamSchema.parse(req.params);
  const body = decisionBodySchema.parse(req.body ?? {});
  const actor = req.user?.username ?? req.user?.name;
  const data = await approveActionRequest(id, body.note, actor);
  return sendSuccess(res, data);
}

export async function postRejectAction(req: Request, res: Response) {
  const { id } = actionParamSchema.parse(req.params);
  const body = decisionBodySchema.parse(req.body ?? {});
  const actor = req.user?.username ?? req.user?.name;
  const data = await rejectActionRequest(id, body.note, actor);
  return sendSuccess(res, data);
}
