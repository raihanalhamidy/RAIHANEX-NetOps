import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { aiActionRequests, aiAuditLogs, customers, networkStates, packages, tickets } from '../db/schema.js';
import { evaluateCustomerAlert } from './diagnostic.service.js';

export async function getDashboardSummary() {
  const [customerRows, allActions, allTickets, recentLogs] = await Promise.all([
    db
      .select({
        customer: customers,
        package: packages,
        networkState: networkStates,
      })
      .from(customers)
      .innerJoin(packages, eq(customers.packageId, packages.id))
      .innerJoin(networkStates, eq(networkStates.customerId, customers.id)),
    db.select().from(aiActionRequests),
    db.select().from(tickets),
    db
      .select({
        log: aiAuditLogs,
        customerName: customers.fullName,
      })
      .from(aiAuditLogs)
      .leftJoin(customers, eq(aiAuditLogs.customerId, customers.id))
      .orderBy(desc(aiAuditLogs.createdAt))
      .limit(5),
  ]);

  const totalCustomers = customerRows.length;
  const alerts = customerRows
    .map(evaluateCustomerAlert)
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const alertCustomerIds = new Set(alerts.map((a) => a.customerId));
  const onlineNormalCount = customerRows.filter(
    (r) => r.networkState.pppoeStatus === 'online' && !alertCustomerIds.has(r.customer.id)
  ).length;

  const onlinePppoeCount = customerRows.filter(
    (r) => r.networkState.pppoeStatus === 'online'
  ).length;

  const pendingActionsCount = allActions.filter((a) => a.status === 'pending').length;
  const openTicketsCount = allTickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress'
  ).length;

  let totalTrafficMbps = 0;
  let totalCapacityMbps = 0;
  const scenarioDistribution: Record<string, number> = {};
  const opticalDistribution: Record<string, number> = {};
  const pppoeDistribution: Record<string, number> = {};
  const billingDistribution: Record<string, number> = {};

  for (const row of customerRows) {
    totalTrafficMbps += Number(row.networkState.currentTrafficMbps);
    totalCapacityMbps += row.package.speedMbps;

    const scenario = row.networkState.scenarioTag;
    scenarioDistribution[scenario] = (scenarioDistribution[scenario] ?? 0) + 1;

    const optical = row.networkState.opticalStatus;
    opticalDistribution[optical] = (opticalDistribution[optical] ?? 0) + 1;

    const pppoe = row.networkState.pppoeStatus;
    pppoeDistribution[pppoe] = (pppoeDistribution[pppoe] ?? 0) + 1;

    const billing = row.customer.billingStatus;
    billingDistribution[billing] = (billingDistribution[billing] ?? 0) + 1;
  }

  const trafficByPackage = Object.values(
    customerRows.reduce<
      Record<
        string,
        {
          packageName: string;
          customerCount: number;
          totalTrafficMbps: number;
          totalCapacityMbps: number;
        }
      >
    >((acc, row) => {
      const key = row.package.id;
      if (!acc[key]) {
        acc[key] = {
          packageName: row.package.name,
          customerCount: 0,
          totalTrafficMbps: 0,
          totalCapacityMbps: 0,
        };
      }
      acc[key].customerCount += 1;
      acc[key].totalTrafficMbps = Number(
        (acc[key].totalTrafficMbps + Number(row.networkState.currentTrafficMbps)).toFixed(2)
      );
      acc[key].totalCapacityMbps += row.package.speedMbps;
      return acc;
    }, {})
  );

  return {
    kpi: {
      totalCustomers,
      onlineNormalCount,
      onlinePppoeCount,
      alertCount: alerts.length,
      criticalAlertCount: alerts.filter((a) => a.severity === 'critical').length,
      pendingActionsCount,
      openTicketsCount,
      totalTrafficMbps: Number(totalTrafficMbps.toFixed(2)),
      totalCapacityMbps,
      avgUtilizationPct:
        totalCapacityMbps > 0 ? Math.round((totalTrafficMbps / totalCapacityMbps) * 100) : 0,
    },
    distributions: {
      scenario: Object.entries(scenarioDistribution).map(([name, count]) => ({ name, count })),
      optical: Object.entries(opticalDistribution).map(([name, count]) => ({ name, count })),
      pppoe: Object.entries(pppoeDistribution).map(([name, count]) => ({ name, count })),
      billing: Object.entries(billingDistribution).map(([name, count]) => ({ name, count })),
    },
    trafficByPackage,
    recentAlerts: alerts.slice(0, 6),
    recentAuditLogs: recentLogs.map((item) => ({
      ...item.log,
      customerName: item.customerName ?? null,
    })),
  };
}
