import {
  TONE_BADGE_CLASSES,
  TONE_DOT_CLASSES,
  evaluateRxPower,
  formatRxPower,
} from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';
import type { OpticalStatus } from '@/types/netops';

interface RxPowerBadgeProps {
  rxPowerDbm: number | string | null | undefined;
  opticalStatus?: OpticalStatus;
  decimals?: number;
  className?: string;
}

export function RxPowerBadge({
  rxPowerDbm,
  opticalStatus,
  decimals = 1,
  className,
}: RxPowerBadgeProps) {
  const evaluation = evaluateRxPower(rxPowerDbm, opticalStatus);

  const displayText =
    evaluation.isLos || opticalStatus === 'los'
      ? 'LOS'
      : evaluation.numeric === null
        ? 'N/A'
        : formatRxPower(evaluation.numeric, decimals);

  return (
    <span
      title={
        evaluation.numeric !== null
          ? `${formatRxPower(evaluation.numeric, 2)} (${evaluation.shortLabel})`
          : evaluation.shortLabel
      }
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-xs font-medium tabular-nums whitespace-nowrap',
        TONE_BADGE_CLASSES[evaluation.tone],
        className
      )}
    >
      <span
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', TONE_DOT_CLASSES[evaluation.tone])}
        aria-hidden="true"
      />
      <span>{displayText}</span>
    </span>
  );
}
