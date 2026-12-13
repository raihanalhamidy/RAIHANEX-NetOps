import type { ticketsId } from '../id/tickets';

export const ticketsEn: Record<keyof typeof ticketsId, string> = {
  // Page & actions
  'tickets.title': 'Tickets',
  'tickets.action.add': 'Ticket',
  'tickets.action.viewDetail': 'View Detail',
  'tickets.action.close': 'Close',

  // Filters & enums
  'tickets.filter.statusAria': 'Filter ticket status',
  'tickets.filter.allStatus': 'All Statuses',
  'tickets.filter.priorityAria': 'Filter ticket priority',
  'tickets.filter.allPriority': 'All Priorities',
  'tickets.status.open': 'Open',
  'tickets.status.in_progress': 'In Progress',
  'tickets.status.resolved': 'Resolved',
  'tickets.priority.low': 'Low',
  'tickets.priority.medium': 'Medium',
  'tickets.priority.high': 'High',
  'tickets.priority.critical': 'Critical',
  'tickets.source.ai': 'AI',
  'tickets.source.aiCopilot': 'AI Copilot',
  'tickets.source.manual': 'Manual',
  'tickets.loadError': 'Failed to load trouble tickets.',
  'tickets.empty': 'No trouble tickets match this filter',

  // Table columns
  'tickets.col.ticket': 'Ticket',
  'tickets.col.customer': 'Customer',
  'tickets.col.priority': 'Priority',
  'tickets.col.source': 'Source',
  'tickets.col.status': 'Status',
  'tickets.col.createdAt': 'Created',
  'tickets.col.actions': 'Actions',
  'tickets.statusSelectAria': 'Change status for ticket {title}',

  // Detail dialog
  'tickets.detail.title': 'Ticket Details',
  'tickets.detail.description': 'Description',
  'tickets.detail.customer': 'Customer',
  'tickets.detail.status': 'Ticket Status',
  'tickets.detail.createdAt': 'Created',
  'tickets.detail.updatedAt': 'Updated',

  // Create dialog
  'tickets.create.title': 'Create Trouble Ticket',
  'tickets.create.customer': 'Customer',
  'tickets.create.customerPlaceholder': 'Select Customer',
  'tickets.create.ticketTitle': 'Ticket Title',
  'tickets.create.ticketTitlePlaceholder': 'Dropcore Re-pull at ODP-02',
  'tickets.create.priority': 'Priority',
  'tickets.create.description': 'Issue Description',
  'tickets.create.descriptionPlaceholder':
    'Initial findings and technician instructions...',
  'tickets.create.submit': 'Save Ticket',
  'tickets.create.submitting': 'Saving...',
  'tickets.create.errCustomer': 'Please select a customer.',
  'tickets.create.errTitle': 'Ticket title must be at least 3 characters.',
  'tickets.create.errDescription': 'Description must be at least 5 characters.',
  'tickets.create.errSubmit': 'Failed to create ticket.',

  // Toasts
  'tickets.toast.createSuccess': 'New trouble ticket created.',
  'tickets.toast.createError': 'Failed to create ticket.',
  'tickets.toast.updateStatusSuccess': 'Ticket status updated to "{status}".',
  'tickets.toast.updateStatusError': 'Failed to update ticket status.',
};
