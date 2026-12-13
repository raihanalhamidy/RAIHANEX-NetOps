export const commonId = {
  // Navigation & shell
  'nav.dashboard': 'Dashboard',
  'nav.copilot': 'AI Copilot',
  'nav.customers': 'Pelanggan',
  'nav.customersSim': 'Pelanggan & Simulasi',
  'nav.billing': 'Tagihan',
  'nav.tickets': 'Tiket Gangguan',
  'nav.auditLogs': 'Audit Log AI',
  'nav.settings': 'Integrasi & Sistem',
  'nav.logout': 'Keluar',
  'nav.logoutAria': 'Keluar dari sesi',
  'nav.logoutSuccess': 'Sesi diakhiri.',
  'nav.openMenu': 'Buka menu navigasi',
  'nav.closeMenu': 'Tutup menu navigasi',
  'nav.mainNav': 'Navigasi utama',
  'nav.language': 'Bahasa',

  // Common actions & labels
  'common.retry': 'Coba Lagi',
  'common.closeDialog': 'Tutup dialog',
  'common.closeDrawer': 'Tutup panel detail',
  'common.approve': 'Setujui',
  'common.reject': 'Tolak',
  'common.customer': 'Pelanggan',
  'common.unknown': 'UNKNOWN',

  // Roles & network modes
  'role.admin': 'Admin',
  'role.operator': 'Operator',
  'mode.live': 'LIVE',
  'mode.simulation': 'SIMULATION',

  // Generic statuses
  'status.online': 'ONLINE',
  'status.offline': 'OFFLINE',
  'status.pending': 'PENDING',
  'status.approved': 'APPROVED',
  'status.executed': 'EXECUTED',
  'status.rejected': 'REJECTED',
  'status.failed': 'FAILED',

  // Relative time suffixes
  'time.secondsShort': '{value}d',
  'time.minutesShort': '{value}m',
  'time.hoursShort': '{value}j',
  'time.daysShort': '{value}h',

  // Action types
  'action.kick_pppoe': 'Reset PPPoE',
  'action.reboot_ont': 'Reboot ONT',
  'action.open_isolation': 'Buka Isolir',
  'action.boost_bandwidth': 'Boost Bandwidth',
  'action.create_ticket': 'Buat Tiket',
  'action.isolate_customer': 'Isolir Pelanggan',
  'action.extend_due_date': 'Perpanjang Tempo',
  'action.create_single_invoice': 'Buat Tagihan',
  'action.pay_invoice': 'Catat Bayar',

  // Scenario labels
  'scenario.normal': 'Normal',
  'scenario.isolated': 'Isolated (Billing)',
  'scenario.pppoe_stuck': 'PPPoE Stuck',
  'scenario.ont_hang': 'ONT Hang (RAM ≥90%)',
  'scenario.high_attenuation': 'Redaman Tinggi',
  'scenario.los': 'LOS (Fiber Cut)',
  'scenario.dying_gasp': 'Dying Gasp (Listrik)',
  'scenario.bandwidth_full': 'Bandwidth Penuh',
  'scenario.offline': 'PPPoE Offline',
} as const;
