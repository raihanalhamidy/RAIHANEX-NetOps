import {
  TONE_BAR_CLASSES,
  TONE_TEXT_CLASSES,
  evaluateRamUsage,
} from '@/config/noc-thresholds';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

interface RamUsageBarProps {
  usagePct: number;
  showBar?: boolean;
  className?: string;
}

export function RamUsageBar({ usagePct, showBar = true, className }: RamUsageBarProps) {
  const { t } = useI18n();
  const { pct, tone, statusLabel } = evaluateRamUsage(usagePct);

  return (
    <div className={cn('inline-flex items-center gap-2 min-w-[84px]', className)}>
      <span
        className={cn('font-mono text-xs font-medium tabular-nums w-9 shrink-0', TONE_TEXT_CLASSES[tone])}
        title={t('noc.ram.tooltip', { pct, status: statusLabel })}
      >
        {pct}%
      </span>

      {showBar && (
        <div
          role="progressbar"
          aria-label={t('noc.ram.ariaLabel')}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 flex-1 min-w-[40px] overflow-hidden rounded-full bg-white/[0.08]"
        >
          <div
            className={cn('h-full rounded-full transition-all duration-300', TONE_BAR_CLASSES[tone])}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
