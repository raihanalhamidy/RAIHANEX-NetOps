import { tool } from 'ai';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  networkStates,
  packages,
  type InvoiceRow,
} from '../../db/schema.js';
import {
  createSingleInvoiceInputSchema,
  extendDueDateInputSchema,
  formatZodError,
  isolateCustomerPayloadSchema,
  openIsolationInputSchema,
  payInvoiceInputSchema,
} from '../../services/action.schemas.js';
import { createActionRequest } from '../../services/action.service.js';
import { recordAuditLog } from '../../services/audit.service.js';
import {
  DEFAULT_FALLBACK_MONTHLY_PRICE,
  computeDueDateForPeriod,
  getCurrentBillingPeriodWib,
  matchBillingPackage,
  resolveSafeDueDay,
} from '../../services/billing/billing.helpers.js';
import { ACTION_TYPES, type ActionType } from '../../types/domain.js';

async function recordBlockedProposal(params: {
  customerId: string;
  sessionId: string | null;
  actionType: ActionType;
  summary: string;
  details?: Record<string, unknown>;
}) {
  await recordAuditLog({
    customerId: params.customerId,
    sessionId: params.sessionId,
    eventType: 'tool_call',
    summary: params.summary,
    details: {
      tool: 'propose_action',
      blockedAction: params.actionType,
      ...(params.details ?? {}),
    },
  });
}

async function resolveCustomerInvoice(
  customerId: string,
  ref: { invoice_id?: string; invoice_number?: string }
): Promise<{ invoice: InvoiceRow } | { error: string }> {
  const rows = ref.invoice_id
    ? await db.select().from(invoices).where(eq(invoices.id, ref.invoice_id)).limit(1)
    : await db
        .select()
        .from(invoices)
        .where(eq(invoices.invoiceNumber, ref.invoice_number!.trim()))
        .limit(1);

  if (rows.length === 0) {
    return { error: 'Invoice yang dirujuk tidak ditemukan di database.' };
  }

  const invoice = rows[0];
  if (invoice.customerId !== customerId) {
    return { error: `Invoice ${invoice.invoiceNumber} bukan milik pelanggan tersebut.` };
  }

  if (
    ref.invoice_number &&
    invoice.invoiceNumber.toLowerCase() !== ref.invoice_number.trim().toLowerCase()
  ) {
    return {
      error: `Nomor invoice '${ref.invoice_number}' tidak cocok dengan invoice_id yang diberikan (${invoice.invoiceNumber}).`,
    };
  }

  return { invoice };
}

export function createActionTools(sessionId: string | null) {
  return {
    propose_action: tool({
      description:
        'Level 2 (HITL — Wajib Persetujuan Admin): Mengajukan usulan tindakan perbaikan jaringan atau aksi billing ke antrean persetujuan Admin (status pending). TIDAK pernah mengeksekusi perubahan jaringan/billing secara langsung.',
      inputSchema: z.object({
        customer_id: z.string().uuid().describe('UUID pelanggan yang menjadi target tindakan'),
        action_type: z.enum(ACTION_TYPES).describe('Jenis aksi yang diusulkan ke Admin'),
        reason: z
          .string()
          .min(5)
          .describe('Alasan teknis atau operasional jelas berdasarkan data aktual'),
        payload: z
          .record(z.string(), z.unknown())
          .optional()
          .default({})
          .describe(
            'Parameter aksi: create_ticket { priority, title, description }; boost_bandwidth { boost_mbps, duration_minutes }; open_isolation/isolate_customer { note? }; extend_due_date { invoice_id|invoice_number, extra_days, note? }; create_single_invoice { billing_period?, amount?, due_date?, note? }; pay_invoice { invoice_id|invoice_number, method, amount?, reference?, note? }'
          ),
      }),
      execute: async ({ customer_id, action_type, reason, payload }) => {
        const rows = await db
          .select({
            customer: customers,
            pkg: packages,
            networkState: networkStates,
          })
          .from(customers)
          .innerJoin(packages, eq(customers.packageId, packages.id))
          .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
          .where(eq(customers.id, customer_id))
          .limit(1);

        if (rows.length === 0) {
          return {
            proposed: false,
            error: `Pelanggan dengan ID ${customer_id} tidak ditemukan.`,
          };
        }

        const { customer, pkg, networkState } = rows[0];
        const rxPower =
          networkState.rxPowerDbm !== null ? Number(networkState.rxPowerDbm) : null;

        // Guardrail FTTH: redaman tinggi <= -27 dBm atau LOS tidak boleh di-reboot
        if (
          action_type === 'reboot_ont' &&
          (networkState.opticalStatus === 'los' || (rxPower !== null && rxPower <= -27))
        ) {
          await recordBlockedProposal({
            customerId: customer.id,
            sessionId,
            actionType: action_type,
            summary: `Guardrail FTTH memblokir usulan reboot_ont untuk ${customer.fullName} karena masalah fisik optik (status: ${networkState.opticalStatus}, Rx: ${rxPower} dBm).`,
            details: {
              opticalStatus: networkState.opticalStatus,
              rxPowerDbm: rxPower,
            },
          });

          return {
            proposed: false,
            error:
              'Ditolak oleh aturan keselamatan FTTH: Pelanggan mengalami LOS atau redaman tinggi (<= -27 dBm) yang merupakan gangguan fisik kabel/konektor. Jangan usulkan reboot_ont; ajukan create_ticket untuk teknisi lapangan.',
          };
        }

        let enrichedPayload: Record<string, unknown> = payload ?? {};

        if (action_type === 'open_isolation') {
          const parsed = openIsolationInputSchema.safeParse(payload ?? {});
          if (!parsed.success) {
            return { proposed: false, error: formatZodError(parsed.error) };
          }

          const openInvoices = await db
            .select({ amount: invoices.amount })
            .from(invoices)
            .where(
              and(
                eq(invoices.customerId, customer.id),
                inArray(invoices.status, ['unpaid', 'overdue'])
              )
            );

          const unpaidCount = openInvoices.length;
          const totalUnpaidAmount = openInvoices.reduce((sum, inv) => sum + inv.amount, 0);
          const hasUnpaidInvoices = unpaidCount > 0;

          enrichedPayload = {
            note: parsed.data.note?.trim() || null,
            has_unpaid_invoices: hasUnpaidInvoices,
            unpaid_invoice_count: unpaidCount,
            total_unpaid_amount: totalUnpaidAmount,
            billing_warning: hasUnpaidInvoices
              ? `Pelanggan masih memiliki ${unpaidCount} tagihan belum lunas (total Rp${totalUnpaidAmount.toLocaleString('id-ID')}).`
              : null,
          };
        } else if (action_type === 'isolate_customer') {
          const parsed = isolateCustomerPayloadSchema.safeParse(payload ?? {});
          if (!parsed.success) {
            return { proposed: false, error: formatZodError(parsed.error) };
          }

          if (customer.billingStatus === 'isolated') {
            await recordBlockedProposal({
              customerId: customer.id,
              sessionId,
              actionType: action_type,
              summary: `Guardrail billing memblokir usulan isolate_customer untuk ${customer.fullName} karena status sudah isolated.`,
            });
            return {
              proposed: false,
              error: `Pelanggan ${customer.fullName} saat ini sudah berstatus 'isolated'.`,
            };
          }

          enrichedPayload = { note: parsed.data.note?.trim() || null };
        } else if (action_type === 'extend_due_date') {
          const parsed = extendDueDateInputSchema.safeParse(payload ?? {});
          if (!parsed.success) {
            return { proposed: false, error: formatZodError(parsed.error) };
          }

          const resolved = await resolveCustomerInvoice(customer.id, parsed.data);
          if ('error' in resolved) {
            return { proposed: false, error: resolved.error };
          }

          const { invoice } = resolved;
          if (invoice.status !== 'unpaid' && invoice.status !== 'overdue') {
            await recordBlockedProposal({
              customerId: customer.id,
              sessionId,
              actionType: action_type,
              summary: `Guardrail billing memblokir extend_due_date untuk ${invoice.invoiceNumber} (status: ${invoice.status}).`,
              details: { invoiceId: invoice.id, status: invoice.status },
            });
            return {
              proposed: false,
              error: `Invoice ${invoice.invoiceNumber} berstatus '${invoice.status}' dan tidak dapat diperpanjang jatuh temponya.`,
            };
          }

          enrichedPayload = {
            invoice_id: invoice.id,
            invoice_number: invoice.invoiceNumber,
            billing_period: invoice.billingPeriod,
            current_due_date: invoice.dueDate,
            extra_days: parsed.data.extra_days,
            note: parsed.data.note?.trim() || null,
          };
        } else if (action_type === 'create_single_invoice') {
          const parsed = createSingleInvoiceInputSchema.safeParse(payload ?? {});
          if (!parsed.success) {
            return { proposed: false, error: formatZodError(parsed.error) };
          }

          const targetPeriod = parsed.data.billing_period || getCurrentBillingPeriodWib();
          const [existingPeriodInvoices, allBillingPackages] = await Promise.all([
            db
              .select({ status: invoices.status, invoiceNumber: invoices.invoiceNumber })
              .from(invoices)
              .where(
                and(
                  eq(invoices.customerId, customer.id),
                  eq(invoices.billingPeriod, targetPeriod)
                )
              ),
            db.select().from(billingPackages),
          ]);

          const activeExisting = existingPeriodInvoices.find((inv) => inv.status !== 'void');
          if (activeExisting) {
            await recordBlockedProposal({
              customerId: customer.id,
              sessionId,
              actionType: action_type,
              summary: `Guardrail billing memblokir create_single_invoice untuk ${customer.fullName} periode ${targetPeriod} karena sudah ada ${activeExisting.invoiceNumber}.`,
              details: { billingPeriod: targetPeriod, existingInvoice: activeExisting.invoiceNumber },
            });
            return {
              proposed: false,
              error: `Pelanggan sudah memiliki tagihan aktif (${activeExisting.invoiceNumber}) pada periode ${targetPeriod}.`,
            };
          }

          const matchedPkg = matchBillingPackage(allBillingPackages, pkg.name, pkg.speedMbps);
          const defaultAmount = matchedPkg
            ? matchedPkg.monthlyPrice
            : pkg.price > 0
              ? pkg.price
              : DEFAULT_FALLBACK_MONTHLY_PRICE;
          const resolvedPackageName = matchedPkg ? matchedPkg.name : pkg.name;
          const resolvedAmount = parsed.data.amount ?? defaultAmount;
          const resolvedDueDate =
            parsed.data.due_date ??
            computeDueDateForPeriod(targetPeriod, resolveSafeDueDay(customer.billingDueDay));

          enrichedPayload = {
            billing_period: targetPeriod,
            ...(parsed.data.amount !== undefined ? { amount: parsed.data.amount } : {}),
            resolved_amount: resolvedAmount,
            ...(parsed.data.due_date !== undefined ? { due_date: parsed.data.due_date } : {}),
            resolved_due_date: resolvedDueDate,
            package_name: resolvedPackageName,
            note: parsed.data.note?.trim() || null,
          };
        } else if (action_type === 'pay_invoice') {
          const parsed = payInvoiceInputSchema.safeParse(payload ?? {});
          if (!parsed.success) {
            return { proposed: false, error: formatZodError(parsed.error) };
          }

          const resolved = await resolveCustomerInvoice(customer.id, parsed.data);
          if ('error' in resolved) {
            return { proposed: false, error: resolved.error };
          }

          const { invoice } = resolved;
          if (invoice.status === 'paid' || invoice.status === 'void') {
            await recordBlockedProposal({
              customerId: customer.id,
              sessionId,
              actionType: action_type,
              summary: `Guardrail billing memblokir pay_invoice untuk ${invoice.invoiceNumber} karena status sudah '${invoice.status}'.`,
              details: { invoiceId: invoice.id, status: invoice.status },
            });
            return {
              proposed: false,
              error: `Invoice ${invoice.invoiceNumber} sudah berstatus '${invoice.status}' dan tidak dapat dibayar.`,
            };
          }

          enrichedPayload = {
            invoice_id: invoice.id,
            invoice_number: invoice.invoiceNumber,
            billing_period: invoice.billingPeriod,
            amount: parsed.data.amount ?? invoice.amount,
            method: parsed.data.method,
            reference: parsed.data.reference?.trim() || null,
            note: parsed.data.note?.trim() || null,
          };
        }

        const created = await createActionRequest({
          customerId: customer.id,
          sessionId,
          actionType: action_type,
          reason,
          payload: enrichedPayload,
        });

        await recordAuditLog({
          customerId: customer.id,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool propose_action membuat permintaan '${action_type}' (status: pending) untuk ${customer.fullName}.`,
          details: {
            tool: 'propose_action',
            actionRequestId: created.id,
            actionType: action_type,
            reason,
            payload: enrichedPayload,
          },
        });

        return {
          proposed: true,
          action_request_id: created.id,
          status: created.status,
          customer_id: customer.id,
          customer_name: customer.fullName,
          action_type: created.actionType,
          reason: created.reason,
          payload: created.payload,
          message: `Usulan aksi '${action_type}' telah disimpan dengan status 'pending'. Admin harus menyetujui Action Card ini sebelum tindakan dijalankan.`,
        };
      },
    }),
  };
}
