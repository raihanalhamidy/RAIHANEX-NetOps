export const auditId = {
  // Page & filters
  'audit.title': 'Audit Log AI',
  'audit.filterAria': 'Filter jenis event audit',
  'audit.filter.all': 'Semua Event',
  'audit.filter.toolCall': 'Tool Call / Proposed',
  'audit.filter.diagnosis': 'Diagnosis',
  'audit.filter.approved': 'Approved',
  'audit.filter.rejected': 'Rejected',
  'audit.filter.executed': 'Executed',
  'audit.action.refresh': 'Refresh Audit Log',
  'audit.action.inspectJson': 'Lihat Payload JSON',
  'audit.loadError': 'Gagal memuat catatan audit log.',
  'audit.empty': 'Belum ada catatan audit untuk filter yang dipilih',

  // Table columns
  'audit.col.time': 'Waktu',
  'audit.col.event': 'Event',
  'audit.col.actor': 'Aktor',
  'audit.col.action': 'Aksi',
  'audit.col.target': 'Target',
  'audit.col.json': 'JSON',

  // Actors & fallbacks
  'audit.actor.ai': 'AI',
  'audit.actor.admin': 'Admin',
  'audit.actor.system': 'Sistem',
  'audit.systemTarget': 'Sistem',
  'audit.globalTarget': 'Global',

  // JSON modal
  'audit.modal.title': 'Payload JSON Audit Log',
  'audit.modal.copy': 'Copy JSON',
  'audit.modal.copied': 'Tersalin',
  'audit.modal.close': 'Tutup',
  'audit.toast.copySuccess': 'Payload JSON disalin ke clipboard.',
  'audit.toast.copyError': 'Gagal menyalin JSON.',
} as const;
