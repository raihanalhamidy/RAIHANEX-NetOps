import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  SCENARIO_STATUS_MAP,
  TONE_HEX_COLORS,
  getScenarioChartColor,
  getScenarioShortLabel,
} from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { CustomerItem } from '@/types/netops';

interface NetworkChartsPanelProps {
  scenarioDistribution: Array<{ name: string; count: number }>;
  customers: CustomerItem[];
  isLoading: boolean;
  className?: string;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#140f12',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '10px',
  color: '#f4f4f5',
  fontSize: '12px',
  fontFamily: 'var(--font-mono)',
};

const getBarColor = (rawName: string) =>
  rawName in SCENARIO_STATUS_MAP ? getScenarioChartColor(rawName) : TONE_HEX_COLORS.crimson;

export function NetworkChartsPanel({
  scenarioDistribution,
  customers,
  isLoading,
  className,
}: NetworkChartsPanelProps) {
  const { t } = useI18n();
  const statusChartData = scenarioDistribution.map((item) => ({
    rawName: item.name,
    label: getScenarioShortLabel(item.name),
    count: item.count,
  }));

  const onlineCustomers = customers.filter(
    (c) =>
      c.networkState.pppoeStatus === 'online' &&
      c.billingStatus !== 'isolated' &&
      c.networkState.scenarioTag !== 'isolated'
  );

  const topTrafficData = [...onlineCustomers]
    .sort(
      (a, b) =>
        b.networkState.currentTrafficMbps - a.networkState.currentTrafficMbps ||
        a.fullName.localeCompare(b.fullName)
    )
    .slice(0, 5)
    .map((c) => ({
      name: c.fullName.split(' ')[0],
      fullName: c.fullName,
      traffic: c.networkState.currentTrafficMbps,
    }));

  const isAllOnlineIdle =
    topTrafficData.length > 0 && topTrafficData.every((item) => item.traffic <= 0);

  return (
    <SurfaceCard
      title={t('dashboard.charts.title')}
      className={cn('flex flex-col', className)}
      bodyClassName="space-y-4"
    >
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : (
        <>
          <div>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {t('dashboard.charts.statusDistribution')}
            </h3>
            <div className="h-40 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusChartData}
                  margin={{ top: 4, right: 8, left: -22, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255, 255, 255, 0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={{ stroke: 'rgba(255, 255, 255, 0.10)' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value: number) => [`${value}`, t('dashboard.charts.devicesSeries')]}
                  />
                  <Bar dataKey="count" name={t('dashboard.charts.devicesSeries')} radius={[4, 4, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell key={entry.rawName} fill={getBarColor(entry.rawName)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {t('dashboard.charts.topTraffic')}
              </h3>
              {isAllOnlineIdle && (
                <span className="font-mono text-[10px] text-zinc-500">
                  {t('dashboard.charts.idleNotice')}
                </span>
              )}
            </div>
            {topTrafficData.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-white/10 bg-surface-muted/50 text-xs text-zinc-500">
                {t('dashboard.charts.emptyTraffic')}
              </div>
            ) : (
              <div className="h-36 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topTrafficData}
                    layout="vertical"
                    margin={{ top: 0, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255, 255, 255, 0.06)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      domain={isAllOnlineIdle ? [0, 1] : [0, 'auto']}
                      tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      axisLine={{ stroke: 'rgba(255, 255, 255, 0.10)' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={64}
                      tick={{ fill: '#e4e4e7', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(220, 38, 38, 0.08)' }}
                      contentStyle={TOOLTIP_STYLE}
                      labelFormatter={(_label, payload) => {
                        const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                        return row?.fullName ?? String(_label ?? '');
                      }}
                      formatter={(value: number) => [`${value} Mbps`, t('dashboard.charts.trafficSeries')]}
                    />
                    <Bar
                      dataKey="traffic"
                      fill={TONE_HEX_COLORS.crimson}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      )}
    </SurfaceCard>
  );
}
