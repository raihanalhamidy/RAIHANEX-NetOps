import type { customersId } from '../id/customers';

export const customersEn: Record<keyof typeof customersId, string> = {
  // Page & actions
  'customers.titleLive': 'Customers',
  'customers.titleSim': 'Customers & Sim',
  'customers.action.sync': 'Sync',
  'customers.action.syncing': 'Syncing...',
  'customers.action.add': 'Customer',
  'customers.action.analyzeAi': 'AI Analyze',
  'customers.analyzePrompt':
    'Please analyze the network condition of customer {name} ({pppoe})',
  'customers.searchLabel': 'Search customers',
  'customers.searchPlaceholder': 'Search name, PPPoE username, or ONT SN...',
  'customers.filterLabel': 'Filter network status',
  'customers.filterAllStatus': 'All Statuses',
  'customers.filterAllScenario': 'All Scenarios',
  'customers.loadError': 'Failed to load customer data.',
  'customers.empty': 'No customers match this filter',

  // Table columns
  'customers.col.customer': 'Customer',
  'customers.col.pppoeOnt': 'PPPoE & ONT',
  'customers.col.billing': 'Billing',
  'customers.col.optical': 'Optical',
  'customers.col.ramTraffic': 'RAM & Traffic',
  'customers.col.actions': 'Actions',
  'customers.col.simulation': 'Simulation',
  'customers.scenarioAria': 'Simulation scenario for {name}',

  // Detail drawer
  'customers.drawer.billingPrefix': 'Billing',
  'customers.drawer.telemetryAria': 'Live Telemetry',
  'customers.drawer.pppoeLabel': 'PPPoE',
  'customers.drawer.ontSnLabel': 'ONT SN',
  'customers.drawer.ramLabel': 'ONT RAM',
  'customers.drawer.trafficLabel': 'Traffic',

  // History tabs
  'customers.history.sectionAria': 'Customer History',
  'customers.history.tablistAria': 'Ticket and audit log history',
  'customers.history.tabTickets': 'Tickets',
  'customers.history.tabAudit': 'Audit Logs',
  'customers.history.emptyTickets': 'No trouble tickets yet',
  'customers.history.emptyAudit': 'No audit log entries yet',
  'customers.history.ticketStatus.open': 'OPEN',
  'customers.history.ticketStatus.in_progress': 'IN PROGRESS',
  'customers.history.ticketStatus.resolved': 'RESOLVED',

  // Quick actions
  'customers.quickActions.title': 'NOC Quick Actions',
  'customers.quickActions.kickPppoe': 'Kick PPPoE',
  'customers.quickActions.confirmKick': 'Confirm Kick?',
  'customers.quickActions.rebootOnt': 'Reboot ONT',
  'customers.quickActions.confirmReboot': 'Confirm Reboot?',
  'customers.quickActions.openIsolation': 'Restore Service',
  'customers.quickActions.confirmOpen': 'Confirm Restore?',
  'customers.quickActions.boostBandwidth': 'Boost Bandwidth',
  'customers.quickActions.confirmBoost': 'Confirm Boost?',
  'customers.quickActions.analyzeCopilot': 'Analyze with AI Copilot',

  // Create customer dialog
  'customers.create.title': 'Add FTTH Customer',
  'customers.create.fullName': 'Full Name',
  'customers.create.fullNamePlaceholder': 'Andi Pratama',
  'customers.create.phone': 'Phone Number',
  'customers.create.phonePlaceholder': '081234567890',
  'customers.create.package': 'Internet Package',
  'customers.create.packagePlaceholder': 'Select Package',
  'customers.create.pppoe': 'PPPoE Username',
  'customers.create.ontSn': 'ONT SN',
  'customers.create.address': 'Installation Address',
  'customers.create.addressPlaceholder': 'Jl. Mawar No. 10, Jakarta',
  'customers.create.billingStatus': 'Initial Billing Status',
  'customers.create.billingPaid': 'Paid',
  'customers.create.billingUnpaid': 'Unpaid',
  'customers.create.billingIsolated': 'Isolated',
  'customers.create.cancel': 'Close',
  'customers.create.submit': 'Save Customer',
  'customers.create.submitting': 'Saving...',
  'customers.create.errFullName': 'Full name must be at least 2 characters.',
  'customers.create.errPhone': 'Phone number must be at least 6 digits.',
  'customers.create.errAddress': 'Address must be at least 5 characters.',
  'customers.create.errPackage': 'Please select an internet package.',
  'customers.create.errPppoe': 'PPPoE username must be at least 3 characters.',
  'customers.create.errOntSn': 'ONT SN must be at least 6 characters.',
  'customers.create.errSubmit': 'Failed to add customer.',

  // Toasts
  'customers.toast.syncSuccess':
    'Sync complete: {total} customers ({imported} new, {updated} updated).',
  'customers.toast.syncError': 'Failed to sync from MikroTik & GenieACS.',
  'customers.toast.scenarioSuccess': 'Scenario for {name} changed to "{scenario}".',
  'customers.toast.scenarioError': 'Failed to update simulation scenario.',
  'customers.toast.createSuccess': 'Customer {name} added.',
  'customers.toast.createError': 'Failed to add customer.',
  'customers.toast.actionError': 'Failed to execute network action.',
};
