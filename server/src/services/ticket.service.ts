import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { customers, packages, tickets } from '../db/schema.js';
import type { TicketPriority, TicketStatus } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';

export interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
}

export async function listTickets(filters: TicketFilters = {}) {
  const rows = await db
    .select({
      ticket: tickets,
      customer: {
        id: customers.id,
        fullName: customers.fullName,
        phone: customers.phone,
        address: customers.address,
        pppoeUsername: customers.pppoeUsername,
        ontSn: customers.ontSn,
      },
      package: {
        id: packages.id,
        name: packages.name,
        speedMbps: packages.speedMbps,
      },
    })
    .from(tickets)
    .innerJoin(customers, eq(tickets.customerId, customers.id))
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .orderBy(desc(tickets.createdAt));

  return rows
    .filter((row) => {
      if (filters.status && row.ticket.status !== filters.status) return false;
      if (filters.priority && row.ticket.priority !== filters.priority) return false;
      return true;
    })
    .map((row) => ({
      ...row.ticket,
      customer: row.customer,
      package: row.package,
    }));
}

export interface CreateTicketInput {
  customerId: string;
  title: string;
  description: string;
  priority?: TicketPriority;
  createdBy?: 'ai' | 'admin';
}

export async function createTicket(input: CreateTicketInput) {
  const existingCustomer = await db
    .select({ id: customers.id })
    .from(customers)
    .where(eq(customers.id, input.customerId))
    .limit(1);

  if (existingCustomer.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const [created] = await db
    .insert(tickets)
    .values({
      customerId: input.customerId,
      title: input.title,
      description: input.description,
      priority: input.priority ?? 'medium',
      status: 'open',
      createdBy: input.createdBy ?? 'admin',
    })
    .returning();

  return created;
}

export interface UpdateTicketInput {
  title?: string;
  description?: string;
  priority?: TicketPriority;
  status?: TicketStatus;
}

export async function updateTicket(ticketId: string, input: UpdateTicketInput) {
  const existing = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (existing.length === 0) {
    throw new AppError('Tiket tidak ditemukan.', 404);
  }

  const [updated] = await db
    .update(tickets)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tickets.id, ticketId))
    .returning();

  return updated;
}
