import { Bot, Users } from 'lucide-react';
import { RamUsageBar } from '@/components/noc/RamUsageBar';
import { RxPowerBadge } from '@/components/noc/RxPowerBadge';
import { StatusPill } from '@/components/noc/StatusPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  TONE_DOT_CLASSES,
  TONE_TEXT_CLASSES,
  formatUptimeCompact,
} from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import {
  SCENARIO_LABEL_KEYS,
  SCENARIO_OPTIONS,
  type CustomerItem,
  type PppoeStatus,
  type ScenarioTag,
} from '@/types/netops';

const PPPOE_STATUS_PILL: Record<
  PppoeStatus,
  { label: string; tone: 'emerald' | 'slate' | 'amber' }
> = {
  online: { label: 'ONLINE', tone: 'emerald' },
  offline: { label: 'OFFLINE', tone: 'slate' },
  stuck: { label: 'STUCK', tone: 'amber' },
};

interface CustomersTableProps {
  titleId: string;
  customers: CustomerItem[];
  isLoading: boolean;
  isLiveMode: boolean;
  selectedCustomerId?: string | null;
  simulatingCustomerId: string | null;
  onSelectCustomer: (customer: CustomerItem) => void;
  onScenarioChange: (customerId: string, scenario: ScenarioTag) => void;
  onAnalyzeCustomer: (customer: CustomerItem) => void;
}

export function CustomersTable({
  titleId,
  customers,
  isLoading,
  isLiveMode,
  selectedCustomerId,
  simulatingCustomerId,
  onSelectCustomer,
  onScenarioChange,
  onAnalyzeCustomer,
}: CustomersTableProps) {
  const { locale, t } = useI18n();

  return (
    <SurfaceCard noPadding className="overflow-hidden">
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={titleId}
        className="overflow-x-auto xl:overflow-x-visible"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-surface-muted/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <tr>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('customers.col.customer')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('customers.col.pppoeOnt')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('customers.col.billing')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('customers.col.optical')}
              </th>
              <th scope="col" className="border-b border-white/[0.08] px-3 py-2.5">
                {t('customers.col.ramTraffic')}
              </th>
              <th
                scope="col"
                className={`border-b border-white/[0.08] px-3 py-2.5 ${
                  isLiveMode ? 'text-right' : ''
                }`}
              >
                {isLiveMode ? t('customers.col.actions') : t('customers.col.simulation')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.06]">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-32" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-44" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-5 w-16" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-6 w-20" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-28" />
                  </td>
                  <td className="px-3 py-2.5">
                    <Skeleton className="h-8 w-10 ml-auto" />
                  </td>
                </tr>
              ))
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4">
                  <EmptyState
                    icon={<Users className="h-4 w-4 text-zinc-400" aria-hidden="true" />}
                    message={t('customers.empty')}
                  />
                </td>
              </tr>
            ) : (
              customers.map((customer) => {
                const ns = customer.networkState;
                const traffic = Number(ns.currentTrafficMbps);
                const pppoeMeta = PPPOE_STATUS_PILL[ns.pppoeStatus];
                const isSimulating = simulatingCustomerId === customer.id;

                return (
                  <tr
                    key={customer.id}
                    onClick={() => onSelectCustomer(customer)}
                    className={`cursor-pointer transition-colors hover:bg-white/[0.03] ${
                      selectedCustomerId === customer.id ? 'bg-accent/10' : ''
                    }`}
                  >
                    <th scope="row" className="px-3 py-2.5 font-normal">
                      <button
                        type="button"
                        title={customer.fullName}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCustomer(customer);
                        }}
                        className="block max-w-[148px] 2xl:max-w-[180px] truncate text-left text-sm font-semibold text-zinc-100 hover:text-accent-soft focus-visible:outline-2 focus-visible:outline-accent-soft cursor-pointer"
                      >
                        {customer.fullName}
                      </button>
                      <div
                        title={customer.package.name}
                        className="mt-0.5 max-w-[148px] 2xl:max-w-[180px] truncate text-xs text-zinc-400"
                      >
                        {customer.package.name}
                      </div>
                    </th>

                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          title={customer.pppoeUsername}
                          className="max-w-[230px] xl:max-w-[260px] 2xl:max-w-none truncate font-mono text-xs text-zinc-200"
                        >
                          {customer.pppoeUsername}
                        </span>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold tracking-wider uppercase',
                            TONE_TEXT_CLASSES[pppoeMeta.tone]
                          )}
                        >
                          <span
                            className={cn('h-1.5 w-1.5 rounded-full', TONE_DOT_CLASSES[pppoeMeta.tone])}
                            aria-hidden="true"
                          />
                          {pppoeMeta.label}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                        <span>{customer.ontSn}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatUptimeCompact(ns.uptimeSeconds, locale)}</span>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <StatusPill billingStatus={customer.billingStatus} />
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <RxPowerBadge
                        rxPowerDbm={ns.rxPowerDbm}
                        opticalStatus={ns.opticalStatus}
                      />
                    </td>

                    <td className="px-3 py-2.5">
                      <RamUsageBar usagePct={ns.ontRamUsagePct} />
                      <div className="mt-1 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                        {traffic.toFixed(1)}/{customer.package.speedMbps} Mbps
                      </div>
                    </td>

                    <td
                      onClick={(e) => e.stopPropagation()}
                      className={`px-3 py-2.5 whitespace-nowrap ${
                        isLiveMode ? 'text-right' : ''
                      }`}
                    >
                      {isLiveMode ? (
                        <IconActionButton
                          variant="primary"
                          tooltipAlign="right"
                          icon={<Bot className="h-4 w-4" aria-hidden="true" />}
                          label={t('customers.action.analyzeAi')}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAnalyzeCustomer(customer);
                          }}
                        />
                      ) : (
                        <Select
                          aria-label={t('customers.scenarioAria', { name: customer.fullName })}
                          value={ns.scenarioTag}
                          disabled={isSimulating}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            onScenarioChange(customer.id, e.target.value as ScenarioTag)
                          }
                          className="h-8 w-[132px] bg-surface-muted/90 text-xs"
                        >
                          {SCENARIO_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {t(SCENARIO_LABEL_KEYS[opt.value])}
                            </option>
                          ))}
                        </Select>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </SurfaceCard>
  );
}
