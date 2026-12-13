import type { nocId } from '../id/noc';

export const nocEn: Record<keyof typeof nocId, string> = {
  'noc.sync.synced': 'Synced {time}',
  'noc.sync.notSynced': 'Not synced',
  'noc.sync.syncing': 'Syncing...',
  'noc.sync.refreshAria': 'Sync now',
  'noc.infra.ariaLabel': 'Infrastructure health status',
  'noc.infra.checking': 'Checking...',
  'noc.infra.connected': 'Connected',
  'noc.infra.offline': 'Offline',
  'noc.infra.unavailable': 'Status unavailable',
  'noc.ram.ariaLabel': 'ONT RAM usage',
  'noc.ram.tooltip': 'ONT RAM: {pct}% ({status})',
};
