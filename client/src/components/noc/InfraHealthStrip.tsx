import { TONE_DOT_CLASSES, type NocTone } from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

export type InfraServiceState = 'healthy' | 'warning' | 'error' | 'checking';

export interface InfraServiceIndicator {
  code: 'DB' | 'MTK' | 'ACS';
  state: InfraServiceState;
  tooltip: string;
}

const STATE_TO_TONE: Record<InfraServiceState, NocTone> = {
  healthy: 'emerald',
  warning: 'amber',
  error: 'rose',
  checking: 'slate',
};

interface InfraHealthStripProps {
  items: InfraServiceIndicator[];
  className?: string;
}

export function InfraHealthStrip({ items, className }: InfraHealthStripProps) {
  const { t } = useI18n();

  return (
    <div
      aria-label={t('noc.infra.ariaLabel')}
      className={cn(
        'flex items-center justify-between gap-1.5 rounded-lg border border-white/[0.08] bg-surface-muted/70 px-2.5 py-2',
        className
      )}
    >
      {items.map((item, index) => {
        const tone = STATE_TO_TONE[item.state];
        const tooltipAlignClass =
          index === 0
            ? 'left-0'
            : index === items.length - 1
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2';
        return (
          <div
            key={item.code}
            tabIndex={0}
            aria-label={`${item.code}: ${item.tooltip}`}
            className="group/infra relative flex items-center gap-1.5 rounded px-1.5 py-0.5 text-zinc-300 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-soft"
          >
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                TONE_DOT_CLASSES[tone],
                item.state === 'checking' && 'animate-pulse'
              )}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-semibold tracking-wider tabular-nums">
              {item.code}
            </span>

            <span
              role="tooltip"
              className={cn(
                'pointer-events-none absolute bottom-full z-50 mb-2 whitespace-nowrap rounded-md border border-white/12 bg-surface-elevated px-2 py-1 font-mono text-[10px] text-zinc-100 opacity-0 shadow-lg transition-opacity group-hover/infra:opacity-100 group-focus-visible/infra:opacity-100',
                tooltipAlignClass
              )}
            >
              {item.tooltip}
            </span>
          </div>
        );
      })}
    </div>
  );
}
