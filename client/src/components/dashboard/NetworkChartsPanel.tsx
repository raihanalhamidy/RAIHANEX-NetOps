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
  TONE_HEX_COLORS,
  getScenarioChartColor,
  getScenarioShortLabel,
} from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';
import type { CustomerItem } from '@/types/netops';

interface NetworkChartsPanelProps {
  scenarioDistribution: Array<{ name: string; count: number }>;
  customers: CustomerItem[];
  isLoading: boolean;
  className?: string;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '0.5rem',
  color: '#f1f5f9',
  fontSize: '12px',
  fontFamily: 'var(--font-mono)',
};

export function NetworkChartsPanel({
  scenarioDistribution,
  customers,
  isLoading,
  className,
}: NetworkChartsPanelProps) {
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
      title="Distribusi Status & Top Trafik"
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
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Distribusi Status
            </h3>
            <div className="h-40 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusChartData}
                  margin={{ top: 4, right: 8, left: -22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={{ stroke: '#334155' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value: number) => [`${value}`, 'Perangkat']}
                  />
                  <Bar dataKey="count" name="Perangkat" radius={[4, 4, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell
                        key={entry.rawName}
                        fill={getScenarioChartColor(entry.rawName)}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-slate-800/60 pt-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Top Trafik (Mbps)
              </h3>
              {isAllOnlineIdle && (
                <span className="font-mono text-[10px] text-slate-500">
                  Pelanggan online idle (0 Mbps)
                </span>
              )}
            </div>
            {topTrafficData.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-slate-800/80 bg-slate-950/40 text-xs text-slate-500">
                Tidak ada pelanggan PPPoE online.
              </div>
            ) : (
              <div className="h-36 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topTrafficData}
                    layout="vertical"
                    margin={{ top: 0, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={isAllOnlineIdle ? [0, 1] : [0, 'auto']}
                      tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      axisLine={{ stroke: '#334155' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={64}
                      tick={{ fill: '#cbd5e1', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                      contentStyle={TOOLTIP_STYLE}
                      labelFormatter={(_label, payload) => {
                        const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                        return row?.fullName ?? String(_label ?? '');
                      }}
                      formatter={(value: number) => [`${value} Mbps`, 'Trafik']}
                    />
                    <Bar
                      dataKey="traffic"
                      fill={TONE_HEX_COLORS.sky}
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
