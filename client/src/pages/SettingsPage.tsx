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
import { useI18n } from '@/contexts/I18nContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { cn } from '@/lib/utils';

export function SettingsPage() {
  const { t } = useI18n();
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
    { label: t('settings.metric.hostRestApi'), value: mikrotik?.host ?? '-', breakAll: true },
    { label: t('settings.metric.latency'), value: mikrotik ? `${mikrotik.latencyMs} ms` : '-' },
    { label: t('settings.metric.routerOsVersion'), value: mikrotik?.version ?? '-' },
    { label: t('settings.metric.routerUptime'), value: mikrotik?.uptime ?? '-' },
    { label: t('settings.metric.pppSecrets'), value: mikrotik?.secretsCount ?? 0, highlight: 'accent' },
    {
      label: t('settings.metric.activeSessions'),
      value: mikrotik?.activeCount ?? 0,
      highlight: 'emerald',
    },
  ];

  const genieacsMetrics: InfraMetricItem[] = [
    { label: t('settings.metric.nbiUrl'), value: genieacs?.nbiUrl ?? '-', scrollX: true },
    { label: t('settings.metric.latency'), value: genieacs ? `${genieacs.latencyMs} ms` : '-' },
    {
      label: t('settings.metric.registeredOnt'),
      value: genieacs?.devicesCount ?? 0,
      highlight: 'emerald',
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('settings.title')}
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
              {isTestingConnection ? t('settings.action.testing') : t('settings.action.testConnection')}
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
              {isSyncing ? t('settings.action.syncing') : t('settings.action.syncImport')}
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
          title={t('settings.infra.mikrotikTitle')}
          icon={<Router className="h-4 w-4 text-accent-soft" aria-hidden="true" />}
          connected={mikrotik?.connected}
          isLoading={isLoading}
          metrics={mikrotikMetrics}
          error={mikrotik?.error}
        />

        <InfraStatusCard
          title={t('settings.infra.genieacsTitle')}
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
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-surface-elevated px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft whitespace-nowrap"
              >
                {t('settings.action.openGenieacs')}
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
