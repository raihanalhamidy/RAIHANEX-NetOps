import type { Request, Response } from 'express';
import { z } from 'zod';
import { createTicket, listTickets, updateTicket } from '../services/ticket.service.js';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../types/domain.js';
import { sendSuccess } from '../utils/apiResponse.js';

const ticketParamSchema = z.object({
  id: z.string().uuid('ID tiket harus berupa UUID'),
});

const listTicketsQuerySchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
});

const createTicketBodySchema = z.object({
  customerId: z.string().uuid('customerId harus berupa UUID'),
  title: z.string().trim().min(3, 'Judul tiket minimal 3 karakter'),
  description: z.string().trim().min(5, 'Deskripsi tiket minimal 5 karakter'),
  priority: z.enum(TICKET_PRIORITIES).optional().default('medium'),
  createdBy: z.enum(['ai', 'admin']).optional().default('admin'),
});

const updateTicketBodySchema = z
  .object({
    title: z.string().trim().min(3).optional(),
    description: z.string().trim().min(5).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    status: z.enum(TICKET_STATUSES).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Minimal satu field harus diisi untuk pembaruan tiket',
  });

export async function getTickets(req: Request, res: Response) {
  const query = listTicketsQuerySchema.parse(req.query);
  const data = await listTickets(query);
  return sendSuccess(res, data);
}

export async function postTicket(req: Request, res: Response) {
  const body = createTicketBodySchema.parse(req.body);
  const data = await createTicket(body);
  return sendSuccess(res, data, 201);
}

export async function patchTicket(req: Request, res: Response) {
  const { id } = ticketParamSchema.parse(req.params);
  const body = updateTicketBodySchema.parse(req.body);
  const data = await updateTicket(id, body);
  return sendSuccess(res, data);
}
