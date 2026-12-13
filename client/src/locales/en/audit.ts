import type { auditId } from '../id/audit';

export const auditEn: Record<keyof typeof auditId, string> = {
  // Page & filters
  'audit.title': 'AI Audit Logs',
  'audit.filterAria': 'Filter audit event type',
  'audit.filter.all': 'All Events',
  'audit.filter.toolCall': 'Tool Call / Proposed',
  'audit.filter.diagnosis': 'Diagnosis',
  'audit.filter.approved': 'Approved',
  'audit.filter.rejected': 'Rejected',
  'audit.filter.executed': 'Executed',
  'audit.action.refresh': 'Refresh Audit Logs',
  'audit.action.inspectJson': 'Inspect JSON Payload',
  'audit.loadError': 'Failed to load audit log records.',
  'audit.empty': 'No audit records match this filter',

  // Table columns
  'audit.col.time': 'Time',
  'audit.col.event': 'Event',
  'audit.col.actor': 'Actor',
  'audit.col.action': 'Action',
  'audit.col.target': 'Target',
  'audit.col.json': 'JSON',

  // Actors & fallbacks
  'audit.actor.ai': 'AI',
  'audit.actor.admin': 'Admin',
  'audit.actor.system': 'System',
  'audit.systemTarget': 'System',
  'audit.globalTarget': 'Global',

  // JSON modal
  'audit.modal.title': 'Audit Log JSON Payload',
  'audit.modal.copy': 'Copy JSON',
  'audit.modal.copied': 'Copied',
  'audit.modal.close': 'Close',
  'audit.toast.copySuccess': 'JSON payload copied to clipboard.',
  'audit.toast.copyError': 'Failed to copy JSON.',
};
