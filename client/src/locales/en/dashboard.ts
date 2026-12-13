import type { dashboardId } from '../id/dashboard';

export const dashboardEn: Record<keyof typeof dashboardId, string> = {
  'dashboard.title': 'NOC Overview',
  'dashboard.telemetrySectionAria': 'Active alerts and network telemetry',
  'dashboard.analyzePrompt': 'Please analyze the network issue for customer {name} ({pppoe})',

  // KPI strip
  'dashboard.kpi.sectionAria': 'KPI Summary',
  'dashboard.kpi.customers': 'CUSTOMERS',
  'dashboard.kpi.pppoeLabel': 'PPPoE',
  'dashboard.kpi.normal': 'NORMAL',
  'dashboard.kpi.ticketsLabel': 'Tickets',
  'dashboard.kpi.alert': 'ALERTS',
  'dashboard.kpi.criticalLabel': 'Critical',
  'dashboard.kpi.traffic': 'TRAFFIC',
  'dashboard.kpi.trafficProgressAria': 'Total traffic utilization',

  // Active alerts panel
  'dashboard.alerts.title': 'Active Alerts',
  'dashboard.alerts.countBadge': '{count} Anomalies',
  'dashboard.alerts.empty': 'All devices operating normally',
  'dashboard.alerts.analyzeAction': 'AI Analyze',

  // Network charts panel
  'dashboard.charts.title': 'Status Distribution & Top Traffic',
  'dashboard.charts.statusDistribution': 'Status Distribution',
  'dashboard.charts.devicesSeries': 'Devices',
  'dashboard.charts.topTraffic': 'Top Traffic (Mbps)',
  'dashboard.charts.idleNotice': 'Online customers idle (0 Mbps)',
  'dashboard.charts.emptyTraffic': 'No online PPPoE customers.',
  'dashboard.charts.trafficSeries': 'Traffic',

  // Pending actions panel
  'dashboard.pending.title': 'Action Queue (HITL)',
  'dashboard.pending.countBadge': '{count} Pending',
  'dashboard.pending.empty': 'No pending AI action proposals',

  // Toasts
  'dashboard.toast.liveSyncSuccess': 'Synced {total} devices ({active} active PPPoE)',
  'dashboard.toast.syncError': 'Failed to sync dashboard data.',
  'dashboard.toast.approveSuccess': 'Action approved and executed.',
  'dashboard.toast.approveError': 'Failed to approve action.',
  'dashboard.toast.rejectSuccess': 'Action proposal rejected.',
  'dashboard.toast.rejectError': 'Failed to reject action.',
};
