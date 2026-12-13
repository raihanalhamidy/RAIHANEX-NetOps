import type { commonId } from '../id/common';

export const commonEn: Record<keyof typeof commonId, string> = {
  // Navigation & shell
  'nav.dashboard': 'Dashboard',
  'nav.copilot': 'AI Copilot',
  'nav.customers': 'Customers',
  'nav.customersSim': 'Customers & Sim',
  'nav.billing': 'Billing',
  'nav.tickets': 'Tickets',
  'nav.auditLogs': 'AI Audit Logs',
  'nav.settings': 'System & Sync',
  'nav.logout': 'Logout',
  'nav.logoutAria': 'Sign out of session',
  'nav.logoutSuccess': 'Session ended.',
  'nav.openMenu': 'Open navigation menu',
  'nav.closeMenu': 'Close navigation menu',
  'nav.mainNav': 'Main navigation',
  'nav.language': 'Language',

  // Common actions & labels
  'common.retry': 'Retry',
  'common.closeDialog': 'Close dialog',
  'common.closeDrawer': 'Close detail panel',
  'common.approve': 'Approve',
  'common.reject': 'Reject',
  'common.customer': 'Customer',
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
  'time.secondsShort': '{value}s',
  'time.minutesShort': '{value}m',
  'time.hoursShort': '{value}h',
  'time.daysShort': '{value}d',

  // Action types
  'action.kick_pppoe': 'Reset PPPoE',
  'action.reboot_ont': 'Reboot ONT',
  'action.open_isolation': 'Restore Service',
  'action.boost_bandwidth': 'Boost Bandwidth',
  'action.create_ticket': 'Create Ticket',
  'action.isolate_customer': 'Isolate Customer',
  'action.extend_due_date': 'Extend Due Date',
  'action.create_single_invoice': 'Create Invoice',
  'action.pay_invoice': 'Record Payment',

  // Scenario labels
  'scenario.normal': 'Normal',
  'scenario.isolated': 'Isolated (Billing)',
  'scenario.pppoe_stuck': 'PPPoE Stuck',
  'scenario.ont_hang': 'ONT Hang (RAM ≥90%)',
  'scenario.high_attenuation': 'High Attenuation',
  'scenario.los': 'LOS (Fiber Cut)',
  'scenario.dying_gasp': 'Dying Gasp (Power)',
  'scenario.bandwidth_full': 'Bandwidth Full',
  'scenario.offline': 'PPPoE Offline',
};
