import type { TranslationDict } from './id';

export const en: TranslationDict = {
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

  // Billing header, tabs & filters
  'billing.title': 'Billing',
  'billing.tab.invoices': 'Invoices',
  'billing.tab.packages': 'Packages',
  'billing.period': 'Period',
  'billing.allPeriods': 'All Periods',
  'billing.searchPlaceholder': 'Search customer, PPPoE, invoice no...',
  'billing.searchLabel': 'Search invoices',
  'billing.emptyInvoices': 'No invoices match this filter',
  'billing.emptyPackages': 'No billing packages configured',

  // KPI cards
  'billing.kpi.totalBilled': 'Total Billed',
  'billing.kpi.paid': 'Collected',
  'billing.kpi.unpaid': 'Unpaid',
  'billing.kpi.overdueIsolated': 'Overdue / Isolated',
  'billing.kpi.invoiceCount': '{count} invoices',
  'billing.kpi.overdueIsolatedCount': '{overdue} overdue · {isolated} isolated',

  // Filter status
  'billing.filter.all': 'All',
  'billing.filter.unpaid': 'Unpaid',
  'billing.filter.overdue': 'Overdue',
  'billing.filter.paid': 'Paid',
  'billing.filter.void': 'Void',

  // Status pills
  'billing.status.paid': 'PAID',
  'billing.status.unpaid': 'UNPAID',
  'billing.status.overdue': 'OVERDUE',
  'billing.status.isolated': 'ISOLATED',
  'billing.status.void': 'VOID',

  // Action labels (1-2 words max)
  'billing.action.generate': 'Generate',
  'billing.action.checkIsolate': 'Check Isolate',
  'billing.action.pay': 'Pay',
  'billing.action.extend': '+Days',
  'billing.action.isolate': 'Isolate',
  'billing.action.restore': 'Restore',
  'billing.action.void': 'Void',
  'billing.action.cancel': 'Cancel',
  'billing.action.save': 'Save',
  'billing.action.add': 'Add',
  'billing.action.edit': 'Edit',
  'billing.action.delete': 'Delete',
  'billing.action.confirm': 'Confirm',

  // Confirm dialogs
  'billing.confirm.generateTitle': 'Generate Invoices',
  'billing.confirm.generateMessage': 'Generate monthly invoices for {period}?',
  'billing.confirm.autoIsolateTitle': 'Check Isolate',
  'billing.confirm.autoIsolateMessage':
    'Customers with overdue invoices will be isolated now.',
  'billing.confirm.voidTitle': 'Void Invoice',
  'billing.confirm.voidMessage': 'Void invoice {invoice} for {customer}?',
  'billing.confirm.restoreTitle': 'Restore Customer',
  'billing.confirm.restoreMessage': 'Restore service for {customer}?',
  'billing.confirm.deletePkgTitle': 'Delete Package',
  'billing.confirm.deletePkgMessage': 'Delete package {name} from billing?',

  // Table columns
  'billing.col.customer': 'Customer',
  'billing.col.package': 'Package',
  'billing.col.amount': 'Amount',
  'billing.col.dueDate': 'Due Date',
  'billing.col.status': 'Status',
  'billing.col.actions': 'Actions',
  'billing.col.name': 'Name',
  'billing.col.mikrotikProfile': 'MikroTik Profile',
  'billing.col.speed': 'Speed',
  'billing.col.price': 'Price',

  // Due indicators & tooltips
  'billing.due.extendedShort': '+{days}d',
  'billing.due.originalTooltip': 'Original: {date}',
  'billing.due.noteTooltip': 'Note: {note}',
  'billing.status.isolatedInvoiceTooltip': 'Invoice status: {status}',

  // Pay modal
  'billing.pay.title': 'Record Payment',
  'billing.pay.method': 'Method',
  'billing.pay.reference': 'Reference',
  'billing.pay.referencePlaceholder': 'Ref / receipt no. (optional)',
  'billing.pay.note': 'Note',
  'billing.pay.notePlaceholder': 'Payment note (optional)',
  'billing.method.cash': 'Cash',
  'billing.method.transfer': 'Transfer',
  'billing.method.qris': 'QRIS',
  'billing.method.other': 'Other',

  // Extend modal
  'billing.extend.title': 'Extend Due Date',
  'billing.extend.currentDue': 'Current Due Date',
  'billing.extend.modeDays': 'Days',
  'billing.extend.modeDate': 'Date',
  'billing.extend.preset3': '+3d',
  'billing.extend.preset7': '+7d',
  'billing.extend.daysLabel': 'Add Days',
  'billing.extend.dateLabel': 'New Due Date',
  'billing.extend.noteLabel': 'Note',
  'billing.extend.notePlaceholder': 'Extension reason (optional)',

  // Package modal
  'billing.package.addTitle': 'Add Package',
  'billing.package.editTitle': 'Edit Package',
  'billing.package.name': 'Package Name',
  'billing.package.mikrotikProfile': 'MikroTik Profile',
  'billing.package.speedMbps': 'Speed (Mbps)',
  'billing.package.monthlyPrice': 'Monthly Price (IDR)',
  'billing.package.active': 'Active Package',

  // Customer drawer billing controls
  'billing.drawer.title': 'Billing',
  'billing.drawer.dueDayLabel': 'Due Day',
  'billing.drawer.dueDayValue': 'Day {day}',
  'billing.drawer.reasonPlaceholder': 'Reason (optional)',

  // Toasts
  'billing.toast.generateSuccess': '{created} invoices generated ({skipped} skipped)',
  'billing.toast.generateError': 'Failed to generate invoices.',
  'billing.toast.paySuccess': 'Invoice {invoice} marked paid.',
  'billing.toast.payRestored': 'Invoice {invoice} paid & isolation restored.',
  'billing.toast.payError': 'Failed to record payment.',
  'billing.toast.extendSuccess': 'Invoice {invoice} due date extended to {date}.',
  'billing.toast.extendRestored': 'Due date extended to {date} & isolation restored.',
  'billing.toast.extendError': 'Failed to extend due date.',
  'billing.toast.voidSuccess': 'Invoice {invoice} voided.',
  'billing.toast.voidError': 'Failed to void invoice.',
  'billing.toast.pkgCreateSuccess': 'Package {name} created.',
  'billing.toast.pkgCreateError': 'Failed to create package.',
  'billing.toast.pkgUpdateSuccess': 'Package {name} updated.',
  'billing.toast.pkgUpdateError': 'Failed to update package.',
  'billing.toast.pkgDeleteSuccess': 'Package {name} deleted.',
  'billing.toast.pkgDeleteError': 'Failed to delete package.',
  'billing.toast.dueDaySuccess': 'Due day updated to day {day}.',
  'billing.toast.dueDayError': 'Failed to update due day.',
  'billing.toast.isolateSuccess': 'Customer {name} isolated.',
  'billing.toast.isolateError': 'Failed to isolate customer.',
  'billing.toast.restoreSuccess': 'Customer {name} restored.',
  'billing.toast.restoreError': 'Failed to restore customer.',
  'billing.toast.autoIsolateSuccess': 'Isolate check: {overdue} overdue, {isolated} isolated.',
  'billing.toast.autoIsolateError': 'Failed to run auto-isolate check.',
};
