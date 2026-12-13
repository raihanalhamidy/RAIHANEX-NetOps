import { Bot, CheckCircle2 } from 'lucide-react';
import { RxPowerBadge } from '@/components/noc/RxPowerBadge';
import { StatusPill } from '@/components/noc/StatusPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TONE_TEXT_CLASSES, evaluateRamUsage } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { DiagnosticAlert } from '@/types/netops';

interface ActiveAlertsPanelProps {
  alerts: DiagnosticAlert[];
  isLoading: boolean;
  onAnalyzeAlert: (alert: DiagnosticAlert) => void;
  className?: string;
}

export function ActiveAlertsPanel({
  alerts,
  isLoading,
  onAnalyzeAlert,
  className,
}: ActiveAlertsPanelProps) {
  const { t } = useI18n();
  const hasCritical = alerts.some((a) => a.severity === 'critical');

  return (
    <SurfaceCard
      title={t('dashboard.alerts.title')}
      noPadding
      className={cn('flex flex-col', className)}
      actions={
        <StatusPill
          label={t('dashboard.alerts.countBadge', { count: alerts.length })}
          tone={hasCritical ? 'rose' : alerts.length > 0 ? 'amber' : 'emerald'}
          pulse={alerts.length > 0}
        />
      }
      bodyClassName="flex-1 min-h-0"
    >
      {isLoading ? (
        <div className="space-y-2.5 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
            message={t('dashboard.alerts.empty')}
          />
        </div>
      ) : (
        <div className="max-h-[372px] divide-y divide-white/[0.06] overflow-y-auto overflow-x-hidden overscroll-contain">
          {alerts.map((alert, idx) => {
            const ramEval = evaluateRamUsage(alert.ontRamUsagePct);

            return (
              <div
                key={alert.customerId}
                className="flex items-center justify-between gap-2.5 px-4 py-2.5 transition-colors hover:bg-white/[0.03]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate text-sm font-semibold text-zinc-100">
                      {alert.fullName}
                    </span>
                    <StatusPill scenario={alert.scenarioTag} className="shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-zinc-400 min-w-0">
                    <span className="truncate">{alert.ontSn}</span>
                    <RxPowerBadge
                      rxPowerDbm={alert.rxPowerDbm}
                      opticalStatus={alert.opticalStatus}
                      className="py-0 text-[11px]"
                    />
                    <span className={cn('whitespace-nowrap', TONE_TEXT_CLASSES[ramEval.tone])}>
                      RAM {ramEval.pct}%
                    </span>
                    <span className="whitespace-nowrap text-zinc-300">
                      {alert.currentTrafficMbps.toFixed(1)}/{alert.speedMbps} Mbps
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                    <IconActionButton
                    variant="primary"
                    tooltipSide={idx === 0 ? 'bottom' : 'top'}
                    tooltipAlign="right"
                    icon={<Bot className="h-4 w-4" aria-hidden="true" />}
                    label={t('dashboard.alerts.analyzeAction')}
                    onClick={() => onAnalyzeAlert(alert)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
}
