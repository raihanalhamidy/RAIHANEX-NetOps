import { useNavigate } from 'react-router-dom';
import { ActiveAlertsPanel } from '@/components/dashboard/ActiveAlertsPanel';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { NetworkChartsPanel } from '@/components/dashboard/NetworkChartsPanel';
import { PendingActionsPanel } from '@/components/dashboard/PendingActionsPanel';
import { LiveSyncPill } from '@/components/noc/LiveSyncPill';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { DiagnosticAlert } from '@/types/netops';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    kpi,
    scenarioDistribution,
    customers,
    alerts,
    pendingActions,
    lastSyncedAt,
    isLoadingSummary,
    isLoadingAlerts,
    isLoadingCharts,
    isLoadingActions,
    isRefreshing,
    busyActionId,
    refresh,
    approveAction,
    rejectAction,
  } = useDashboardData();

  const handleAnalyzeAlert = (alert: DiagnosticAlert) => {
    const prompt = `Tolong analisa gangguan pelanggan ${alert.fullName} (${alert.pppoeUsername})`;
    navigate(
      `/copilot?customerId=${encodeURIComponent(alert.customerId)}&autoPrompt=${encodeURIComponent(prompt)}`
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="NOC Overview"
        actions={
          <LiveSyncPill
            lastSyncedAt={lastSyncedAt}
            isSyncing={isRefreshing}
            onRefresh={() => void refresh()}
          />
        }
      />

      <KpiStrip kpi={kpi} isLoading={isLoadingSummary} />

      <section
        aria-label="Alert aktif dan telemetri jaringan"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <ActiveAlertsPanel
          alerts={alerts}
          isLoading={isLoadingAlerts}
          onAnalyzeAlert={handleAnalyzeAlert}
          className="lg:col-span-6"
        />

        <NetworkChartsPanel
          scenarioDistribution={scenarioDistribution}
          customers={customers}
          isLoading={isLoadingCharts}
          className="lg:col-span-6"
        />
      </section>

      <PendingActionsPanel
        actions={pendingActions}
        isLoading={isLoadingActions}
        busyActionId={busyActionId}
        onApprove={approveAction}
        onReject={rejectAction}
      />
    </div>
  );
}
