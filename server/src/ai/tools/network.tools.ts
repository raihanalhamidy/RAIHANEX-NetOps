import { tool } from 'ai';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  aiActionRequests,
  customers,
  invoices,
  networkStates,
  packages,
  tickets,
} from '../../db/schema.js';
import { recordAuditLog } from '../../services/audit.service.js';
import {
  listActiveAlerts,
  searchCustomersByQuery,
} from '../../services/customer.service.js';
import { evaluateCustomerAlert } from '../../services/diagnostic.service.js';

export function createNetworkTools(sessionId: string | null) {
  return {
    check_customer_status: tool({
      description:
        'Level 1 (Read-Only): Cari data pelanggan FTTH beserta paket, ringkasan status jaringan, dan ringkasan tagihan aktif berdasarkan nama, pppoe_username, SN ONT, atau UUID pelanggan.',
      inputSchema: z.object({
        query: z
          .string()
          .min(1)
          .describe('Kata kunci pencarian (nama pelanggan, username PPPoE, SN ONT, atau UUID)'),
      }),
      execute: async ({ query }) => {
        const matches = await searchCustomersByQuery(query);

        const matchIds = matches.map((item) => item.id);
        const openInvoiceRows =
          matchIds.length > 0
            ? await db
                .select({
                  customerId: invoices.customerId,
                  amount: invoices.amount,
                })
                .from(invoices)
                .where(
                  and(
                    inArray(invoices.customerId, matchIds),
                    inArray(invoices.status, ['unpaid', 'overdue'])
                  )
                )
            : [];

        const unpaidSummaryByCustomer = new Map<string, { count: number; totalAmount: number }>();
        for (const inv of openInvoiceRows) {
          const current = unpaidSummaryByCustomer.get(inv.customerId) ?? {
            count: 0,
            totalAmount: 0,
          };
          current.count += 1;
          current.totalAmount += inv.amount;
          unpaidSummaryByCustomer.set(inv.customerId, current);
        }

        await recordAuditLog({
          customerId: matches.length === 1 ? matches[0].id : null,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool check_customer_status dipanggil untuk query "${query}" (${matches.length} hasil).`,
          details: {
            tool: 'check_customer_status',
            query,
            matchCount: matches.length,
          },
        });

        if (matches.length === 0) {
          return {
            found: false,
            message: `Tidak ditemukan pelanggan yang cocok dengan kata kunci "${query}".`,
            customers: [],
          };
        }

        return {
          found: true,
          count: matches.length,
          customers: matches.map((item) => {
            const unpaid = unpaidSummaryByCustomer.get(item.id) ?? { count: 0, totalAmount: 0 };
            return {
              customer_id: item.id,
              full_name: item.fullName,
              phone: item.phone,
              address: item.address,
              pppoe_username: item.pppoeUsername,
              ont_sn: item.ontSn,
              billing_status: item.billingStatus,
              billing_due_day: item.billingDueDay,
              unpaid_invoice_count: unpaid.count,
              total_unpaid_amount: unpaid.totalAmount,
              package_name: item.package.name,
              package_speed_mbps: item.package.speedMbps,
              pppoe_status: item.networkState.pppoeStatus,
              optical_status: item.networkState.opticalStatus,
              rx_power_dbm: item.networkState.rxPowerDbm,
              scenario_tag: item.networkState.scenarioTag,
              active_alert: item.alert?.issueTitle ?? null,
            };
          }),
        };
      },
    }),

    check_network_telemetry: tool({
      description:
        'Level 1 (Read-Only): Ambil detail telemetri jaringan lengkap (rx_power_dbm, optical_status, pppoe_status, ont_ram_usage_pct, trafik, uptime) serta tiket & aksi pending milik seorang pelanggan.',
      inputSchema: z.object({
        customer_id: z.string().uuid().describe('UUID pelanggan yang akan diperiksa telemetrinya'),
      }),
      execute: async ({ customer_id }) => {
        const rows = await db
          .select({
            customer: customers,
            package: packages,
            networkState: networkStates,
          })
          .from(customers)
          .innerJoin(packages, eq(customers.packageId, packages.id))
          .innerJoin(networkStates, eq(networkStates.customerId, customers.id))
          .where(eq(customers.id, customer_id))
          .limit(1);

        if (rows.length === 0) {
          await recordAuditLog({
            customerId: null,
            sessionId,
            eventType: 'tool_call',
            summary: `Tool check_network_telemetry gagal: pelanggan ${customer_id} tidak ditemukan.`,
            details: { tool: 'check_network_telemetry', customer_id, found: false },
          });

          return {
            found: false,
            message: `Pelanggan dengan ID ${customer_id} tidak ditemukan.`,
          };
        }

        const row = rows[0];
        const rxPower =
          row.networkState.rxPowerDbm !== null ? Number(row.networkState.rxPowerDbm) : null;
        const traffic = Number(row.networkState.currentTrafficMbps);
        const utilizationPct =
          row.package.speedMbps > 0 ? Math.round((traffic / row.package.speedMbps) * 100) : 0;

        const [recentTickets, pendingActions] = await Promise.all([
          db
            .select()
            .from(tickets)
            .where(eq(tickets.customerId, customer_id))
            .orderBy(desc(tickets.createdAt))
            .limit(5),
          db
            .select()
            .from(aiActionRequests)
            .where(eq(aiActionRequests.customerId, customer_id))
            .orderBy(desc(aiActionRequests.createdAt))
            .limit(5),
        ]);

        const alert = evaluateCustomerAlert(row);

        const telemetryResult = {
          found: true,
          customer_id: row.customer.id,
          full_name: row.customer.fullName,
          pppoe_username: row.customer.pppoeUsername,
          ont_sn: row.customer.ontSn,
          billing_status: row.customer.billingStatus,
          package: {
            name: row.package.name,
            speed_mbps: row.package.speedMbps,
            price_idr: row.package.price,
          },
          telemetry: {
            pppoe_status: row.networkState.pppoeStatus,
            optical_status: row.networkState.opticalStatus,
            rx_power_dbm: rxPower,
            ont_ram_usage_pct: row.networkState.ontRamUsagePct,
            current_traffic_mbps: traffic,
            traffic_utilization_pct: utilizationPct,
            uptime_seconds: row.networkState.uptimeSeconds,
            scenario_tag: row.networkState.scenarioTag,
            updated_at: row.networkState.updatedAt,
          },
          diagnostic_alert: alert
            ? {
                severity: alert.severity,
                issue_title: alert.issueTitle,
                hint: alert.diagnosisHint,
                recommended_action: alert.recommendedAction,
              }
            : null,
          open_tickets: recentTickets.filter((t) => t.status !== 'resolved'),
          pending_action_requests: pendingActions.filter((a) => a.status === 'pending'),
        };

        await recordAuditLog({
          customerId: row.customer.id,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool check_network_telemetry memeriksa ${row.customer.fullName} (Rx: ${rxPower ?? 'NULL'} dBm, PPPoE: ${row.networkState.pppoeStatus}, Optik: ${row.networkState.opticalStatus}).`,
          details: {
            tool: 'check_network_telemetry',
            telemetry: telemetryResult.telemetry,
          },
        });

        return telemetryResult;
      },
    }),

    list_active_alerts: tool({
      description:
        'Level 1 (Read-Only): Ambil seluruh daftar pelanggan yang sedang mengalami gangguan atau anomali jaringan (scenario_tag bukan normal atau melewati ambang batas FTTH).',
      inputSchema: z.object({
        severity: z
          .enum(['all', 'critical', 'warning'])
          .optional()
          .default('all')
          .describe('Filter tingkat keparahan alert: all, critical, atau warning'),
      }),
      execute: async ({ severity }) => {
        const alerts = await listActiveAlerts(severity);

        await recordAuditLog({
          customerId: null,
          sessionId,
          eventType: 'tool_call',
          summary: `Tool list_active_alerts dipanggil (filter: ${severity}, ditemukan ${alerts.length} alert aktif).`,
          details: {
            tool: 'list_active_alerts',
            severity,
            alertCount: alerts.length,
          },
        });

        return {
          total_alerts: alerts.length,
          alerts: alerts.map((a) => ({
            customer_id: a.customerId,
            full_name: a.fullName,
            pppoe_username: a.pppoeUsername,
            ont_sn: a.ontSn,
            package_name: a.packageName,
            billing_status: a.billingStatus,
            pppoe_status: a.pppoeStatus,
            optical_status: a.opticalStatus,
            rx_power_dbm: a.rxPowerDbm,
            ont_ram_usage_pct: a.ontRamUsagePct,
            current_traffic_mbps: a.currentTrafficMbps,
            traffic_utilization_pct: a.trafficUtilizationPct,
            scenario_tag: a.scenarioTag,
            severity: a.severity,
            issue_title: a.issueTitle,
            recommended_action: a.recommendedAction,
          })),
        };
      },
    }),
  };
}
