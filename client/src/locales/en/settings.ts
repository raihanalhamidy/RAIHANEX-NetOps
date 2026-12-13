import type { settingsId } from '../id/settings';

export const settingsEn: Record<keyof typeof settingsId, string> = {
  // Page & actions
  'settings.title': 'System & Sync',
  'settings.action.testConnection': 'Test Connection',
  'settings.action.testing': 'Testing...',
  'settings.action.syncImport': 'Sync & Import',
  'settings.action.syncing': 'Syncing...',
  'settings.action.openGenieacs': 'Open GenieACS UI',

  // Network mode card
  'settings.mode.title': 'Network Operation Mode',
  'settings.mode.adminOnly': 'Admin Only',
  'settings.mode.activeBadge': 'ACTIVE',
  'settings.mode.liveTitle': 'LIVE Mode (MikroTik + GenieACS)',
  'settings.mode.liveSubtitle': 'Auto-import PPP secrets & 30s telemetry sync',
  'settings.mode.simTitle': 'Simulation Mode (Fallback)',
  'settings.mode.simSubtitle': 'Local PostgreSQL scenario simulator',
  'settings.mode.confirmTitle': 'Switch Operation Mode',
  'settings.mode.confirmToLive':
    'Switch to LIVE mode to read and synchronize real MikroTik and GenieACS devices?',
  'settings.mode.confirmToSim':
    'Switch to SIMULATION mode using the local PostgreSQL simulator?',
  'settings.mode.confirmAction': 'Switch Mode',
  'settings.mode.cancelAction': 'Cancel',

  // Sync summary strip
  'settings.sync.lastSynced': 'Last Synced',
  'settings.sync.never': 'Never',
  'settings.sync.total': 'Total',
  'settings.sync.new': 'New',
  'settings.sync.updated': 'Updated',
  'settings.sync.pppoe': 'PPPoE',
  'settings.sync.ont': 'ONT',
  'settings.sync.lastError': 'Last sync failed: {error}',

  // Infra cards & metrics
  'settings.infra.connected': 'CONNECTED',
  'settings.infra.error': 'ERROR',
  'settings.infra.mikrotikTitle': 'MikroTik RouterOS v7',
  'settings.infra.genieacsTitle': 'GenieACS TR-069',
  'settings.metric.hostRestApi': 'REST API Host',
  'settings.metric.latency': 'Latency',
  'settings.metric.routerOsVersion': 'RouterOS Version',
  'settings.metric.routerUptime': 'Router Uptime',
  'settings.metric.pppSecrets': 'PPP Secrets',
  'settings.metric.activeSessions': 'Active Sessions',
  'settings.metric.nbiUrl': 'NBI URL',
  'settings.metric.registeredOnt': 'Registered ONTs',

  // Toasts
  'settings.toast.modeLiveSyncWarning':
    'Switched to LIVE mode, but initial sync failed: {error}',
  'settings.toast.modeLiveWithSync':
    'LIVE mode active. {total} customers synced ({imported} new).',
  'settings.toast.modeLive': 'Operation mode switched to LIVE.',
  'settings.toast.modeSim': 'Operation mode switched to SIMULATION (Fallback).',
  'settings.toast.modeError': 'Failed to switch operation mode.',
  'settings.toast.testSuccess':
    'Connection healthy — MikroTik ({mtkMs} ms) & GenieACS ({acsMs} ms).',
  'settings.toast.testPartialError':
    'Some devices did not respond. Check the status cards below.',
  'settings.toast.testError': 'Connection test failed.',
  'settings.toast.syncSuccess':
    'Sync complete: {total} customers ({imported} new, {updated} updated).',
  'settings.toast.syncError': 'LIVE sync failed.',
};
