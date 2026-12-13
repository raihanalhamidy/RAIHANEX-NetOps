export const settingsId = {
  // Page & actions
  'settings.title': 'Integrasi & Sistem',
  'settings.action.testConnection': 'Test Connection',
  'settings.action.testing': 'Menguji...',
  'settings.action.syncImport': 'Sync & Import',
  'settings.action.syncing': 'Menyinkronkan...',
  'settings.action.openGenieacs': 'Buka GenieACS UI',

  // Network mode card
  'settings.mode.title': 'Mode Operasi Jaringan',
  'settings.mode.adminOnly': 'Khusus Admin',
  'settings.mode.activeBadge': 'AKTIF',
  'settings.mode.liveTitle': 'Mode LIVE (MikroTik + GenieACS)',
  'settings.mode.liveSubtitle': 'Auto-import PPP secrets & sync telemetri 30s',
  'settings.mode.simTitle': 'Mode Simulasi (Fallback)',
  'settings.mode.simSubtitle': 'Simulator skenario lokal pada PostgreSQL',
  'settings.mode.confirmTitle': 'Ubah Mode Operasi',
  'settings.mode.confirmToLive':
    'Aktifkan mode LIVE untuk membaca & menyinkronkan perangkat MikroTik dan GenieACS?',
  'settings.mode.confirmToSim':
    'Alihkan ke mode SIMULATION menggunakan data simulator lokal PostgreSQL?',
  'settings.mode.confirmAction': 'Ubah Mode',
  'settings.mode.cancelAction': 'Batal',

  // Sync summary strip
  'settings.sync.lastSynced': 'Last Synced',
  'settings.sync.never': 'Belum pernah',
  'settings.sync.total': 'Total',
  'settings.sync.new': 'Baru',
  'settings.sync.updated': 'Update',
  'settings.sync.pppoe': 'PPPoE',
  'settings.sync.ont': 'ONT',
  'settings.sync.lastError': 'Sync terakhir gagal: {error}',

  // Infra cards & metrics
  'settings.infra.connected': 'CONNECTED',
  'settings.infra.error': 'ERROR',
  'settings.infra.mikrotikTitle': 'MikroTik RouterOS v7',
  'settings.infra.genieacsTitle': 'GenieACS TR-069',
  'settings.metric.hostRestApi': 'Host REST API',
  'settings.metric.latency': 'Latency',
  'settings.metric.routerOsVersion': 'Versi RouterOS',
  'settings.metric.routerUptime': 'Uptime Router',
  'settings.metric.pppSecrets': 'PPP Secrets',
  'settings.metric.activeSessions': 'Active Sessions',
  'settings.metric.nbiUrl': 'NBI URL',
  'settings.metric.registeredOnt': 'ONT Terdaftar',

  // Toasts
  'settings.toast.modeLiveSyncWarning':
    'Mode diubah ke LIVE, namun sync awal gagal: {error}',
  'settings.toast.modeLiveWithSync':
    'Mode LIVE aktif. {total} pelanggan tersinkronisasi ({imported} baru).',
  'settings.toast.modeLive': 'Mode operasi diubah ke LIVE.',
  'settings.toast.modeSim': 'Mode operasi dialihkan ke SIMULATION (Fallback).',
  'settings.toast.modeError': 'Gagal mengubah mode operasi.',
  'settings.toast.testSuccess':
    'Koneksi berhasil — MikroTik ({mtkMs} ms) & GenieACS ({acsMs} ms).',
  'settings.toast.testPartialError':
    'Sebagian perangkat tidak merespons. Periksa detail kartu status.',
  'settings.toast.testError': 'Uji koneksi gagal.',
  'settings.toast.syncSuccess':
    'Sync selesai: {total} pelanggan ({imported} baru, {updated} diperbarui).',
  'settings.toast.syncError': 'Sinkronisasi LIVE gagal.',
} as const;
