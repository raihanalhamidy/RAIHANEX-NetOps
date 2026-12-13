export const copilotId = {
  // Header & status
  'copilot.historyToggleAria': 'Toggle Riwayat Chat',
  'copilot.historyButton': 'Riwayat',
  'copilot.statusAnalyzing': 'Menganalisa...',
  'copilot.statusReady': 'Siap',
  'copilot.newChat': 'Chat Baru',
  'copilot.actionQueue': 'Action Queue',
  'copilot.chatAreaAria': 'Area percakapan AI Copilot',

  // Empty state & composer
  'copilot.empty.subtitle': 'Partner analisa FTTH, billing pelanggan, dan persetujuan tindakan NOC',
  'copilot.quickPrompt.alerts': 'Cek seluruh alert dan anomali jaringan aktif saat ini',
  'copilot.quickPrompt.optical': 'Analisa pelanggan dengan redaman optik tinggi atau LOS',
  'copilot.quickPrompt.billing': 'Siapa saja pelanggan yang telat bayar atau terisolir bulan ini?',
  'copilot.quickPrompt.summary': 'Buatkan ringkasan kesehatan jaringan FTTH dan status billing hari ini',
  'copilot.composer.label': 'Pesan untuk {copilotName}',
  'copilot.composer.placeholder':
    'Diskusikan kondisi pelanggan, cek tunggakan, atau ajukan tindakan NOC...',
  'copilot.composer.sendAria': 'Kirim pesan',

  // Messages & tool invocations
  'copilot.tools.checking': 'Memeriksa {count} tool...',
  'copilot.tools.checked': '{count} tool diperiksa',
  'copilot.tools.done': 'Selesai',
  'copilot.tools.running': 'Berjalan',
  'copilot.tools.inputLabel': 'Input',
  'copilot.tools.outputLabel': 'Output',
  'copilot.typingIndicator': 'Sedang menganalisa telemetri...',

  // History drawer
  'copilot.history.newSession': 'Sesi Baru',
  'copilot.history.closeAria': 'Tutup panel riwayat chat',
  'copilot.history.empty': 'Belum ada riwayat percakapan.',
  'copilot.history.deleteAria': 'Hapus sesi {title}',
  'copilot.history.drawerAria': 'Riwayat percakapan',

  // Action drawer
  'copilot.drawer.title': 'Action Queue (HITL)',
  'copilot.drawer.pendingBadge': '{count} Pending',
  'copilot.drawer.closeAria': 'Tutup panel Action Queue',
  'copilot.drawer.empty': 'Belum ada usulan aksi jaringan atau billing dari AI Copilot.',
  'copilot.drawer.drawerAria': 'Antrean persetujuan aksi jaringan',

  // Hook & toasts
  'copilot.session.untitled': 'Percakapan Baru',
  'copilot.toast.deleteSuccess': 'Sesi percakapan dihapus.',
  'copilot.toast.deleteError': 'Gagal menghapus sesi.',
  'copilot.toast.approveSuccess': 'Aksi AI disetujui dan dieksekusi.',
  'copilot.toast.approveError': 'Gagal menyetujui aksi.',
  'copilot.toast.rejectSuccess': 'Usulan aksi AI ditolak dan dicatat ke audit log.',
  'copilot.toast.rejectError': 'Gagal menolak aksi.',
  'copilot.toast.createSessionError': 'Gagal memulai sesi chat.',
  'copilot.toast.sendError': 'Gagal mengirim pesan ke AI Copilot.',
  'copilot.toast.autoAnalyzeError': 'Gagal memulai analisa AI otomatis.',

  // Action presentation
  'copilot.action.unpaidWarningFallback': 'Pelanggan masih memiliki {count} tagihan belum lunas.',
  'copilot.action.field.activeInvoices': 'Tagihan Aktif',
  'copilot.action.value.invoiceCount': '{count} tagihan',
  'copilot.action.field.totalArrears': 'Total Tunggakan',
  'copilot.action.field.note': 'Catatan',
  'copilot.action.field.invoice': 'No. Tagihan',
  'copilot.action.field.period': 'Periode',
  'copilot.action.field.currentDue': 'Tempo Saat Ini',
  'copilot.action.field.extension': 'Perpanjangan',
  'copilot.action.value.extraDays': '+{days} hari',
  'copilot.action.field.package': 'Paket',
  'copilot.action.field.amount': 'Nominal',
  'copilot.action.value.overrideSuffix': ' (Override)',
  'copilot.action.field.dueDate': 'Jatuh Tempo',
  'copilot.action.field.method': 'Metode',
  'copilot.action.field.reference': 'Referensi',
  'copilot.action.field.targetSpeed': 'Target Speed',
  'copilot.action.field.duration': 'Durasi',
  'copilot.action.value.durationMinutes': '{minutes} menit',
  'copilot.action.field.priority': 'Prioritas',
  'copilot.action.field.title': 'Judul',
  'copilot.action.field.description': 'Deskripsi',
  'copilot.action.method.cash': 'Tunai',
  'copilot.action.method.transfer': 'Transfer',
  'copilot.action.method.qris': 'QRIS',
  'copilot.action.method.other': 'Lainnya',
} as const;
