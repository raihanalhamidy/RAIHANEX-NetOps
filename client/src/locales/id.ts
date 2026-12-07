export const id = {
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

  // Billing header, tabs & filters
  'billing.title': 'Tagihan',
  'billing.tab.invoices': 'Tagihan',
  'billing.tab.packages': 'Paket',
  'billing.period': 'Periode',
  'billing.allPeriods': 'Semua Periode',
  'billing.searchPlaceholder': 'Cari pelanggan, PPPoE, no. invoice...',
  'billing.searchLabel': 'Cari tagihan',
  'billing.emptyInvoices': 'Tidak ada tagihan untuk filter ini',
  'billing.emptyPackages': 'Belum ada paket billing terdaftar',

  // KPI cards
  'billing.kpi.totalBilled': 'Total Tagihan',
  'billing.kpi.paid': 'Terbayar',
  'billing.kpi.unpaid': 'Belum Bayar',
  'billing.kpi.overdueIsolated': 'Telat / Isolir',
  'billing.kpi.invoiceCount': '{count} tagihan',
  'billing.kpi.overdueIsolatedCount': '{overdue} telat · {isolated} isolir',

  // Filter status
  'billing.filter.all': 'Semua',
  'billing.filter.unpaid': 'Belum Bayar',
  'billing.filter.overdue': 'Telat',
  'billing.filter.paid': 'Lunas',
  'billing.filter.void': 'Batal',

  // Status pills
  'billing.status.paid': 'LUNAS',
  'billing.status.unpaid': 'BELUM BAYAR',
  'billing.status.overdue': 'TELAT',
  'billing.status.isolated': 'ISOLIR',
  'billing.status.void': 'BATAL',

  // Action labels (1-2 words max)
  'billing.action.generate': 'Buat Tagihan',
  'billing.action.checkIsolate': 'Cek Isolir',
  'billing.action.pay': 'Bayar',
  'billing.action.extend': '+Hari',
  'billing.action.isolate': 'Isolir',
  'billing.action.restore': 'Buka',
  'billing.action.void': 'Batal',
  'billing.action.cancel': 'Batal',
  'billing.action.save': 'Simpan',
  'billing.action.add': 'Tambah',
  'billing.action.edit': 'Edit',
  'billing.action.delete': 'Hapus',
  'billing.action.confirm': 'Konfirmasi',

  // Confirm dialogs
  'billing.confirm.generateTitle': 'Buat Tagihan',
  'billing.confirm.generateMessage': 'Buat tagihan bulanan periode {period}?',
  'billing.confirm.autoIsolateTitle': 'Cek Isolir',
  'billing.confirm.autoIsolateMessage':
    'Pelanggan dengan tagihan lewat jatuh tempo akan diisolir sekarang.',
  'billing.confirm.voidTitle': 'Batalkan Tagihan',
  'billing.confirm.voidMessage': 'Batalkan tagihan {invoice} milik {customer}?',
  'billing.confirm.restoreTitle': 'Buka Isolir',
  'billing.confirm.restoreMessage': 'Buka isolir layanan untuk {customer}?',
  'billing.confirm.deletePkgTitle': 'Hapus Paket',
  'billing.confirm.deletePkgMessage': 'Hapus paket {name} dari daftar billing?',

  // Table columns
  'billing.col.customer': 'Pelanggan',
  'billing.col.package': 'Paket',
  'billing.col.amount': 'Nominal',
  'billing.col.dueDate': 'Jatuh Tempo',
  'billing.col.status': 'Status',
  'billing.col.actions': 'Aksi',
  'billing.col.name': 'Nama',
  'billing.col.mikrotikProfile': 'Profil MikroTik',
  'billing.col.speed': 'Kecepatan',
  'billing.col.price': 'Harga',

  // Due indicators & tooltips
  'billing.due.extendedShort': '+{days} hr',
  'billing.due.originalTooltip': 'Awal: {date}',
  'billing.due.noteTooltip': 'Catatan: {note}',
  'billing.status.isolatedInvoiceTooltip': 'Status tagihan: {status}',

  // Pay modal
  'billing.pay.title': 'Pembayaran Tagihan',
  'billing.pay.method': 'Metode',
  'billing.pay.reference': 'Referensi',
  'billing.pay.referencePlaceholder': 'No. ref / bukti transfer (opsional)',
  'billing.pay.note': 'Catatan',
  'billing.pay.notePlaceholder': 'Catatan pembayaran (opsional)',
  'billing.method.cash': 'Cash',
  'billing.method.transfer': 'Transfer',
  'billing.method.qris': 'QRIS',
  'billing.method.other': 'Lainnya',

  // Extend modal
  'billing.extend.title': 'Perpanjang Jatuh Tempo',
  'billing.extend.currentDue': 'Jatuh Tempo Saat Ini',
  'billing.extend.modeDays': 'Hari',
  'billing.extend.modeDate': 'Tanggal',
  'billing.extend.preset3': '+3 hr',
  'billing.extend.preset7': '+7 hr',
  'billing.extend.daysLabel': 'Tambah Hari',
  'billing.extend.dateLabel': 'Tanggal Baru',
  'billing.extend.noteLabel': 'Catatan',
  'billing.extend.notePlaceholder': 'Alasan perpanjangan (opsional)',

  // Package modal
  'billing.package.addTitle': 'Tambah Paket',
  'billing.package.editTitle': 'Edit Paket',
  'billing.package.name': 'Nama Paket',
  'billing.package.mikrotikProfile': 'Profil MikroTik',
  'billing.package.speedMbps': 'Kecepatan (Mbps)',
  'billing.package.monthlyPrice': 'Harga Bulanan (Rp)',
  'billing.package.active': 'Paket Aktif',

  // Customer drawer billing controls
  'billing.drawer.title': 'Billing',
  'billing.drawer.dueDayLabel': 'Jatuh Tempo',
  'billing.drawer.dueDayValue': 'Tgl {day}',
  'billing.drawer.reasonPlaceholder': 'Alasan (opsional)',

  // Toasts
  'billing.toast.generateSuccess': '{created} tagihan dibuat ({skipped} dilewati)',
  'billing.toast.generateError': 'Gagal membuat tagihan.',
  'billing.toast.paySuccess': 'Tagihan {invoice} lunas.',
  'billing.toast.payRestored': 'Tagihan {invoice} lunas & isolir dibuka.',
  'billing.toast.payError': 'Gagal mencatat pembayaran.',
  'billing.toast.extendSuccess': 'Jatuh tempo {invoice} diperpanjang ke {date}.',
  'billing.toast.extendRestored': 'Jatuh tempo diperpanjang ke {date} & isolir dibuka.',
  'billing.toast.extendError': 'Gagal memperpanjang jatuh tempo.',
  'billing.toast.voidSuccess': 'Tagihan {invoice} dibatalkan.',
  'billing.toast.voidError': 'Gagal membatalkan tagihan.',
  'billing.toast.pkgCreateSuccess': 'Paket {name} ditambahkan.',
  'billing.toast.pkgCreateError': 'Gagal menambahkan paket.',
  'billing.toast.pkgUpdateSuccess': 'Paket {name} diperbarui.',
  'billing.toast.pkgUpdateError': 'Gagal memperbarui paket.',
  'billing.toast.pkgDeleteSuccess': 'Paket {name} dihapus.',
  'billing.toast.pkgDeleteError': 'Gagal menghapus paket.',
  'billing.toast.dueDaySuccess': 'Jatuh tempo diubah ke tanggal {day}.',
  'billing.toast.dueDayError': 'Gagal memperbarui jatuh tempo.',
  'billing.toast.isolateSuccess': 'Pelanggan {name} diisolir.',
  'billing.toast.isolateError': 'Gagal mengisolir pelanggan.',
  'billing.toast.restoreSuccess': 'Isolir pelanggan {name} dibuka.',
  'billing.toast.restoreError': 'Gagal membuka isolir pelanggan.',
  'billing.toast.autoIsolateSuccess': 'Cek isolir: {overdue} telat, {isolated} diisolir.',
  'billing.toast.autoIsolateError': 'Gagal menjalankan cek isolir.',
} as const;

export type TranslationKey = keyof typeof id;
export type TranslationDict = Record<TranslationKey, string>;
