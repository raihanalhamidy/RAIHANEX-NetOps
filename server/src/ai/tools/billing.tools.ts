import { tool } from 'ai';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  billingPackages,
  customers,
  invoices,
  packages,
  payments,
} from '../../db/schema.js';
import { BILLING_PERIOD_REGEX } from '../../services/action.schemas.js';
import { recordAuditLog } from '../../services/audit.service.js';
import {
  getBillingSummary,
  listInvoices,
} from '../../services/billing.service.js';
import {
  DEFAULT_FALLBACK_MONTHLY_PRICE,
  matchBillingPackage,
} from '../../services/billing/billing.helpers.js';

export function createBillingTools(sessionId: string | null) {
  return {
    check_customer_billing: tool({
      description:
        'Level 1 (Read-Only): Periksa detail billing seorang pelanggan: status billing, tanggal jatuh tempo, harga paket bulanan, ringkasan tunggakan, maksimal 12 invoice terbaru, dan maksimal 5 riwayat pembayaran terbaru.',
      inputSchema: z.object({
        customer_id: z.string().uuid().describe('UUID pelanggan yang akan diperiksa tagihannya'),
      }),
      execute: async ({ customer_id }) => {
        const customerRows = await db
          .select({
            customer: customers,
            pkg: packages,
          })
          .from(customers)
          .innerJoin(packages, eq(customers.packageId, packages.id))
          .where(eq(customers.id, customer_id))
          .limit(1);

        if (customerRows.length === 0) {
          await recordAuditLog({
            customerId: null,
            sessionId,
            eventType: 'tool_call',
            summary: `Tool check_customer_billing gagal: pelanggan ${customer_id} tidak ditemukan.`,
            details: { tool: 'check_customer_billing', customer_id, found: false },
          });

          return {
            found: false,
            message: `Pelanggan dengan ID ${customer_id} tidak ditemukan.`,
          };
        }

        const { customer, pkg } = customerRows[0];

        const [allBillingPackages, openInvoices, recentInvoices, recentPayments] =
          await Promise.all([
            db.select().from(billingPackages),
            db
              .select({
                status: invoices.status,
                amount: invoices.amount,
              })
              .from(invoices)
              .where(
                and(
                  eq(invoices.customerId, customer_id),
                  inArray(invoices.status, ['unpaid', 'overdue'])
                )
              ),
            db
              .select()
              .from(invoices)
              .where(eq(invoices.customerId, customer_id))
              .orderBy(desc(invoices.billingPeriod), desc(invoices.createdAt))
              .limit(12),
            db
              .select()
              .from(payments)
              .where(eq(payments.customerId, customer_id))
              .orderBy(desc(payments.paidAt))
              .limit(5),
          ]);

        const matchedPkg = matchBillingPackage(allBillingPackages, pkg.name, pkg.speedMbps);
        const monthlyPrice = matchedPkg
          ? matchedPkg.monthlyPrice
          : pkg.price > 0
            ? pkg.price
            : DEFAULT_FALLBACK_MONTHLY_PRICE;

        let unpaidCount = 0;
        let overdueCount = 0;
        let totalUnpaidAmount = 0;
        for (const inv of openInvoices) {
          if (inv.status === 'overdue') overdueCount += 1;
          else unpaidCount += 1;
          totalUnpaidAmount += inv.amount;
        }

        await recordAuditLog({
          customerId: customer.id,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool check_customer_billing memeriksa tagihan ${customer.fullName} (unpaid: ${unpaidCount}, overdue: ${overdueCount}, total tunggakan: Rp${totalUnpaidAmount.toLocaleString('id-ID')}).`,
          details: {
            tool: 'check_customer_billing',
            billingStatus: customer.billingStatus,
            unpaidCount,
            overdueCount,
            totalUnpaidAmount,
            invoiceCount: recentInvoices.length,
            paymentCount: recentPayments.length,
          },
        });

        return {
          found: true,
          customer_id: customer.id,
          full_name: customer.fullName,
          pppoe_username: customer.pppoeUsername,
          billing_status: customer.billingStatus,
          billing_due_day: customer.billingDueDay,
          package: {
            name: matchedPkg ? matchedPkg.name : pkg.name,
            speed_mbps: pkg.speedMbps,
            monthly_price: monthlyPrice,
          },
          summary: {
            unpaid_count: unpaidCount,
            overdue_count: overdueCount,
            open_invoice_count: unpaidCount + overdueCount,
            total_unpaid_amount: totalUnpaidAmount,
          },
          invoices: recentInvoices.map((inv) => ({
            id: inv.id,
            invoice_number: inv.invoiceNumber,
            billing_period: inv.billingPeriod,
            amount: inv.amount,
            original_due_date: inv.originalDueDate,
            due_date: inv.dueDate,
            extension_days: inv.extensionDays,
            extension_note: inv.extensionNote,
            status: inv.status,
            paid_at: inv.paidAt,
          })),
          recent_payments: recentPayments.map((pay) => ({
            invoice_id: pay.invoiceId,
            amount: pay.amount,
            method: pay.method,
            reference: pay.reference,
            note: pay.note,
            paid_at: pay.paidAt,
          })),
        };
      },
    }),

    get_billing_overview: tool({
      description:
        'Level 1 (Read-Only): Ambil ringkasan KPI billing global atau per periode (YYYY-MM) beserta daftar tagihan sesuai filter status untuk menjawab pertanyaan rekap tagihan/tunggakan lintas pelanggan.',
      inputSchema: z.object({
        billing_period: z
          .string()
          .regex(BILLING_PERIOD_REGEX, "Format billing_period harus 'YYYY-MM'")
          .optional()
          .describe('Opsional filter periode tagihan dalam format YYYY-MM, misal 2026-12'),
        status: z
          .enum(['all', 'unpaid', 'overdue', 'paid', 'void'])
          .optional()
          .default('all')
          .describe('Filter status tagihan: all, unpaid, overdue, paid, atau void'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .default(20)
          .describe('Jumlah maksimal baris tagihan yang dikembalikan (1-50, default 20)'),
      }),
      execute: async ({ billing_period, status, limit }) => {
        const openConditions = [inArray(invoices.status, ['unpaid', 'overdue'])];
        if (billing_period) {
          openConditions.push(eq(invoices.billingPeriod, billing_period));
        }

        const [summary, invoiceRows, openPeriodInvoices] = await Promise.all([
          getBillingSummary(billing_period),
          listInvoices({
            period: billing_period,
            status: status === 'all' ? undefined : status,
          }),
          db
            .select({
              status: invoices.status,
              amount: invoices.amount,
            })
            .from(invoices)
            .where(and(...openConditions)),
        ]);

        let unpaidOnlyCount = 0;
        let unpaidOnlyAmount = 0;
        let overdueCount = 0;
        let overdueAmount = 0;

        for (const row of openPeriodInvoices) {
          if (row.status === 'overdue') {
            overdueCount += 1;
            overdueAmount += row.amount;
          } else {
            unpaidOnlyCount += 1;
            unpaidOnlyAmount += row.amount;
          }
        }

        const filteredInvoiceCount = invoiceRows.length;
        const filteredTotalAmount = invoiceRows.reduce((sum, inv) => sum + inv.amount, 0);
        const sliced = invoiceRows.slice(0, limit);

        await recordAuditLog({
          customerId: null,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool get_billing_overview dipanggil (periode: ${billing_period ?? 'semua'}, status: ${status}, cocok: ${filteredInvoiceCount} invoice).`,
          details: {
            tool: 'get_billing_overview',
            billingPeriod: billing_period ?? null,
            status,
            limit,
            totalMatching: filteredInvoiceCount,
            filteredTotalAmount,
          },
        });

        return {
          billing_period: billing_period ?? null,
          status_filter: status,
          summary,
          total_matching_invoices: filteredInvoiceCount,
          filtered_invoice_count: filteredInvoiceCount,
          filtered_total_amount: filteredTotalAmount,
          returned_count: sliced.length,
          outstanding_breakdown: {
            unpaid_only_count: unpaidOnlyCount,
            unpaid_only_amount: unpaidOnlyAmount,
            overdue_count: overdueCount,
            overdue_amount: overdueAmount,
            total_outstanding_amount: unpaidOnlyAmount + overdueAmount,
          },
          invoices: sliced.map((inv) => ({
            invoice_id: inv.id,
            invoice_number: inv.invoiceNumber,
            customer_id: inv.customer.id,
            customer_name: inv.customer.fullName,
            pppoe_username: inv.customer.pppoeUsername,
            billing_period: inv.billingPeriod,
            amount: inv.amount,
            due_date: inv.dueDate,
            status: inv.status,
            billing_status: inv.customer.billingStatus,
          })),
        };
      },
    }),
  };
}
