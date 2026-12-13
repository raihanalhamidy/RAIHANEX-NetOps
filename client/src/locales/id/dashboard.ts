export const dashboardId = {
  'dashboard.title': 'NOC Overview',
  'dashboard.telemetrySectionAria': 'Alert aktif dan telemetri jaringan',
  'dashboard.analyzePrompt': 'Tolong analisa gangguan pelanggan {name} ({pppoe})',

  // KPI strip
  'dashboard.kpi.sectionAria': 'Ringkasan KPI',
  'dashboard.kpi.customers': 'PELANGGAN',
  'dashboard.kpi.pppoeLabel': 'PPPoE',
  'dashboard.kpi.normal': 'NORMAL',
  'dashboard.kpi.ticketsLabel': 'Tiket',
  'dashboard.kpi.alert': 'ALERT',
  'dashboard.kpi.criticalLabel': 'Kritis',
  'dashboard.kpi.traffic': 'TRAFIK',
  'dashboard.kpi.trafficProgressAria': 'Utilisasi trafik total',

  // Active alerts panel
  'dashboard.alerts.title': 'Active Alerts',
  'dashboard.alerts.countBadge': '{count} Anomali',
  'dashboard.alerts.empty': 'Semua perangkat beroperasi normal',
  'dashboard.alerts.analyzeAction': 'Analisa AI',

  // Network charts panel
  'dashboard.charts.title': 'Distribusi Status & Top Trafik',
  'dashboard.charts.statusDistribution': 'Distribusi Status',
  'dashboard.charts.devicesSeries': 'Perangkat',
  'dashboard.charts.topTraffic': 'Top Trafik (Mbps)',
  'dashboard.charts.idleNotice': 'Pelanggan online idle (0 Mbps)',
  'dashboard.charts.emptyTraffic': 'Tidak ada pelanggan PPPoE online.',
  'dashboard.charts.trafficSeries': 'Trafik',

  // Pending actions panel
  'dashboard.pending.title': 'Action Queue (HITL)',
  'dashboard.pending.countBadge': '{count} Pending',
  'dashboard.pending.empty': 'Tidak ada usulan aksi AI menunggu persetujuan',

  // Toasts
  'dashboard.toast.liveSyncSuccess': 'Synced {total} perangkat ({active} PPPoE aktif)',
  'dashboard.toast.syncError': 'Gagal menyinkronkan data dashboard.',
  'dashboard.toast.approveSuccess': 'Aksi disetujui dan dieksekusi.',
  'dashboard.toast.approveError': 'Gagal menyetujui aksi.',
  'dashboard.toast.rejectSuccess': 'Usulan aksi ditolak.',
  'dashboard.toast.rejectError': 'Gagal menolak aksi.',
} as const;
