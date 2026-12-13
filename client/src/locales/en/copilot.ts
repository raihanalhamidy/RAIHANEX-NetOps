import type { copilotId } from '../id/copilot';

export const copilotEn: Record<keyof typeof copilotId, string> = {
  // Header & status
  'copilot.historyToggleAria': 'Toggle Chat History',
  'copilot.historyButton': 'History',
  'copilot.statusAnalyzing': 'Analyzing...',
  'copilot.statusReady': 'Ready',
  'copilot.newChat': 'New Chat',
  'copilot.actionQueue': 'Action Queue',
  'copilot.chatAreaAria': 'AI Copilot conversation area',

  // Empty state & composer
  'copilot.empty.subtitle': 'FTTH diagnostics, customer billing, and NOC action approval partner',
  'copilot.quickPrompt.alerts': 'Check all active network alerts and anomalies right now',
  'copilot.quickPrompt.optical': 'Analyze customers with high optical attenuation or LOS',
  'copilot.quickPrompt.billing': 'Which customers are overdue or isolated this month?',
  'copilot.quickPrompt.summary': 'Summarize today’s FTTH network health and billing status',
  'copilot.composer.label': 'Message for {copilotName}',
  'copilot.composer.placeholder':
    'Discuss customer status, check overdue invoices, or propose a NOC action...',
  'copilot.composer.sendAria': 'Send message',

  // Messages & tool invocations
  'copilot.tools.checking': 'Running {count} tool(s)...',
  'copilot.tools.checked': '{count} tool(s) checked',
  'copilot.tools.done': 'Done',
  'copilot.tools.running': 'Running',
  'copilot.tools.inputLabel': 'Input',
  'copilot.tools.outputLabel': 'Output',
  'copilot.typingIndicator': 'Analyzing telemetry...',

  // History drawer
  'copilot.history.newSession': 'New Session',
  'copilot.history.closeAria': 'Close chat history panel',
  'copilot.history.empty': 'No conversation history yet.',
  'copilot.history.deleteAria': 'Delete session {title}',
  'copilot.history.drawerAria': 'Conversation history',

  // Action drawer
  'copilot.drawer.title': 'Action Queue (HITL)',
  'copilot.drawer.pendingBadge': '{count} Pending',
  'copilot.drawer.closeAria': 'Close Action Queue panel',
  'copilot.drawer.empty': 'No network or billing action proposals from AI Copilot yet.',
  'copilot.drawer.drawerAria': 'Network action approval queue',

  // Hook & toasts
  'copilot.session.untitled': 'New Conversation',
  'copilot.toast.deleteSuccess': 'Conversation session deleted.',
  'copilot.toast.deleteError': 'Failed to delete session.',
  'copilot.toast.approveSuccess': 'AI action approved and executed.',
  'copilot.toast.approveError': 'Failed to approve action.',
  'copilot.toast.rejectSuccess': 'AI action proposal rejected and recorded in audit log.',
  'copilot.toast.rejectError': 'Failed to reject action.',
  'copilot.toast.createSessionError': 'Failed to start chat session.',
  'copilot.toast.sendError': 'Failed to send message to AI Copilot.',
  'copilot.toast.autoAnalyzeError': 'Failed to start automatic AI analysis.',

  // Action presentation
  'copilot.action.unpaidWarningFallback': 'Customer still has {count} unpaid invoice(s).',
  'copilot.action.field.activeInvoices': 'Active Invoices',
  'copilot.action.value.invoiceCount': '{count} invoice(s)',
  'copilot.action.field.totalArrears': 'Total Arrears',
  'copilot.action.field.note': 'Note',
  'copilot.action.field.invoice': 'Invoice',
  'copilot.action.field.period': 'Period',
  'copilot.action.field.currentDue': 'Current Due',
  'copilot.action.field.extension': 'Extension',
  'copilot.action.value.extraDays': '+{days} days',
  'copilot.action.field.package': 'Package',
  'copilot.action.field.amount': 'Amount',
  'copilot.action.value.overrideSuffix': ' (Override)',
  'copilot.action.field.dueDate': 'Due Date',
  'copilot.action.field.method': 'Method',
  'copilot.action.field.reference': 'Reference',
  'copilot.action.field.targetSpeed': 'Target Speed',
  'copilot.action.field.duration': 'Duration',
  'copilot.action.value.durationMinutes': '{minutes} min',
  'copilot.action.field.priority': 'Priority',
  'copilot.action.field.title': 'Title',
  'copilot.action.field.description': 'Description',
  'copilot.action.method.cash': 'Cash',
  'copilot.action.method.transfer': 'Transfer',
  'copilot.action.method.qris': 'QRIS',
  'copilot.action.method.other': 'Other',
};
