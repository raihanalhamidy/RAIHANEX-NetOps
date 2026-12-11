import { Activity, ExternalLink, RefreshCw, Router, Wifi } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BillingAutomationCard } from '@/components/settings/BillingAutomationCard';
import {
  InfraStatusCard,
  type InfraMetricItem,
} from '@/components/settings/InfraStatusCard';
import { NetworkModeCard } from '@/components/settings/NetworkModeCard';
import { deriveGenieacsUiUrl } from '@/components/settings/settingsHelpers';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { cn } from '@/lib/utils';

export function SettingsPage() {
  const {
    status,
    activeMode,
    mikrotik,
    genieacs,
    isLoading,
    isChangingMode,
    isTestingConnection,
    isSyncing,
    setMode,
    testConnection,
    triggerSync,
  } = useSystemSettings();

  const location = useLocation();
  const genieacsUiUrl = deriveGenieacsUiUrl(genieacs?.nbiUrl);

  useEffect(() => {
    if (location.hash !== '#billing-automation') return;
    const frameId = requestAnimationFrame(() => {
      document
        .getElementById('billing-automation')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [location.hash]);

  const mikrotikMetrics: InfraMetricItem[] = [
    { label: 'Host REST API', value: mikrotik?.host ?? '-', breakAll: true },
    { label: 'Latency', value: mikrotik ? `${mikrotik.latencyMs} ms` : '-' },
    { label: 'Versi RouterOS', value: mikrotik?.version ?? '-' },
    { label: 'Uptime Router', value: mikrotik?.uptime ?? '-' },
    { label: 'PPP Secrets', value: mikrotik?.secretsCount ?? 0, highlight: 'sky' },
    { label: 'Active Sessions', value: mikrotik?.activeCount ?? 0, highlight: 'emerald' },
  ];

  const genieacsMetrics: InfraMetricItem[] = [
    { label: 'NBI URL', value: genieacs?.nbiUrl ?? '-', scrollX: true },
    { label: 'Latency', value: genieacs ? `${genieacs.latencyMs} ms` : '-' },
    { label: 'ONT Terdaftar', value: genieacs?.devicesCount ?? 0, highlight: 'emerald' },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Integrasi & Sistem"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={testConnection}
              disabled={isTestingConnection || isLoading}
            >
              <Activity
                className={cn('h-3.5 w-3.5', isTestingConnection && 'animate-pulse')}
                aria-hidden="true"
              />
              {isTestingConnection ? 'Menguji...' : 'Test Connection'}
            </Button>

            <Button
              size="sm"
              variant="primary"
              onClick={triggerSync}
              disabled={isSyncing || isLoading}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')}
                aria-hidden="true"
              />
              {isSyncing ? 'Menyinkronkan...' : 'Sync & Import'}
            </Button>
          </>
        }
      />

      <NetworkModeCard
        activeMode={activeMode}
        isChangingMode={isChangingMode}
        lastSyncedAt={status?.lastSyncedAt}
        lastSyncSummary={status?.lastSyncSummary}
        lastSyncError={status?.lastSyncError}
        onSelectMode={setMode}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InfraStatusCard
          title="MikroTik RouterOS v7"
          icon={<Router className="h-4 w-4 text-sky-400" aria-hidden="true" />}
          connected={mikrotik?.connected}
          isLoading={isLoading}
          metrics={mikrotikMetrics}
          error={mikrotik?.error}
        />

        <InfraStatusCard
          title="GenieACS TR-069"
          icon={<Wifi className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
          connected={genieacs?.connected}
          isLoading={isLoading}
          metrics={genieacsMetrics}
          error={genieacs?.error}
          footerAction={
            genieacsUiUrl ? (
              <a
                href={genieacsUiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap"
              >
                Buka GenieACS UI
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : undefined
          }
        />
      </div>

      <BillingAutomationCard />
    </div>
  );
}
