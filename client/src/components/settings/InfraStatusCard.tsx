import type { ReactNode } from 'react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

export interface InfraMetricItem {
  label: string;
  value: ReactNode;
  highlight?: 'accent' | 'emerald';
  breakAll?: boolean;
  scrollX?: boolean;
  colSpan?: 1 | 2;
}

interface InfraStatusCardProps {
  title: string;
  icon: ReactNode;
  connected?: boolean;
  isLoading: boolean;
  metrics: InfraMetricItem[];
  footerAction?: ReactNode;
  error?: string | null;
}

export function InfraStatusCard({
  title,
  icon,
  connected = false,
  isLoading,
  metrics,
  footerAction,
  error,
}: InfraStatusCardProps) {
  const { t } = useI18n();

  return (
    <SurfaceCard
      title={
        <span className="inline-flex items-center gap-2">
          {icon}
          {title}
        </span>
      }
      actions={
        isLoading ? (
          <Skeleton className="h-5 w-24" />
        ) : (
          <StatusPill
            label={connected ? t('settings.infra.connected') : t('settings.infra.error')}
            tone={connected ? 'emerald' : 'rose'}
          />
        )
      }
      bodyClassName="space-y-3"
    >
      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.07] bg-surface-muted/80 p-3.5 text-xs">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className={cn(metric.colSpan === 2 && 'col-span-2', 'min-w-0')}
              >
                <dt className="text-zinc-400">{metric.label}</dt>
                <dd
                  className={cn(
                    'mt-1 font-mono tabular-nums',
                    metric.highlight === 'accent'
                      ? 'text-sm font-semibold text-accent-soft'
                      : metric.highlight === 'emerald'
                        ? 'text-sm font-semibold text-emerald-400'
                        : 'text-zinc-100',
                    metric.breakAll && 'break-all',
                    metric.scrollX && 'whitespace-nowrap overflow-x-auto'
                  )}
                >
                  {metric.value}
                </dd>
              </div>
            ))}

            {footerAction && (
              <div className="flex items-end sm:justify-end">{footerAction}</div>
            )}
          </dl>

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}
        </>
      )}
    </SurfaceCard>
  );
}
