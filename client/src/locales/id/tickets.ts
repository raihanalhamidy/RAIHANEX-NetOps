export const ticketsId = {
  // Page & actions
  'tickets.title': 'Tiket Gangguan',
  'tickets.action.add': 'Tiket',
  'tickets.action.viewDetail': 'Lihat Detail',
  'tickets.action.close': 'Tutup',

  // Filters & enums
  'tickets.filter.statusAria': 'Filter status tiket',
  'tickets.filter.allStatus': 'Semua Status',
  'tickets.filter.priorityAria': 'Filter prioritas tiket',
  'tickets.filter.allPriority': 'Semua Prioritas',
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
  'tickets.loadError': 'Gagal memuat daftar tiket gangguan.',
  'tickets.empty': 'Belum ada tiket gangguan yang sesuai filter',

  // Table columns
  'tickets.col.ticket': 'Tiket',
  'tickets.col.customer': 'Pelanggan',
  'tickets.col.priority': 'Prioritas',
  'tickets.col.source': 'Sumber',
  'tickets.col.status': 'Status',
  'tickets.col.createdAt': 'Dibuat',
  'tickets.col.actions': 'Aksi',
  'tickets.statusSelectAria': 'Ubah status tiket {title}',

  // Detail dialog
  'tickets.detail.title': 'Detail Tiket Gangguan',
  'tickets.detail.description': 'Deskripsi',
  'tickets.detail.customer': 'Pelanggan',
  'tickets.detail.status': 'Status Tiket',
  'tickets.detail.createdAt': 'Dibuat',
  'tickets.detail.updatedAt': 'Update',

  // Create dialog
  'tickets.create.title': 'Buat Tiket Gangguan',
  'tickets.create.customer': 'Pelanggan',
  'tickets.create.customerPlaceholder': 'Pilih Pelanggan',
  'tickets.create.ticketTitle': 'Judul Tiket',
  'tickets.create.ticketTitlePlaceholder': 'Penarikan Ulang Dropcore ODP-02',
  'tickets.create.priority': 'Prioritas',
  'tickets.create.description': 'Deskripsi Masalah',
  'tickets.create.descriptionPlaceholder':
    'Hasil pengecekan awal dan instruksi teknisi...',
  'tickets.create.submit': 'Simpan Tiket',
  'tickets.create.submitting': 'Menyimpan...',
  'tickets.create.errCustomer': 'Pilih pelanggan terkait.',
  'tickets.create.errTitle': 'Judul tiket minimal 3 karakter.',
  'tickets.create.errDescription': 'Deskripsi minimal 5 karakter.',
  'tickets.create.errSubmit': 'Gagal membuat tiket.',

  // Toasts
  'tickets.toast.createSuccess': 'Tiket gangguan baru berhasil dibuat.',
  'tickets.toast.createError': 'Gagal membuat tiket.',
  'tickets.toast.updateStatusSuccess': 'Status tiket diperbarui ke "{status}".',
  'tickets.toast.updateStatusError': 'Gagal memperbarui status tiket.',
} as const;
