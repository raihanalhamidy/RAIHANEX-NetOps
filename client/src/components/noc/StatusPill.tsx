import {
  ACTION_STATUS_MAP,
  BILLING_STATUS_MAP,
  SCENARIO_STATUS_MAP,
  TICKET_PRIORITY_MAP,
  TONE_BADGE_CLASSES,
  TONE_DOT_CLASSES,
  type NocTone,
} from '@/config/noc-thresholds';
import { cn } from '@/lib/utils';
import type { ActionStatus, BillingStatus, ScenarioTag, TicketPriority } from '@/types/netops';

interface StatusPillProps {
  label?: string;
  tone?: NocTone;
  scenario?: ScenarioTag;
  billingStatus?: BillingStatus;
  ticketPriority?: TicketPriority;
  actionStatus?: ActionStatus;
  pulse?: boolean;
  className?: string;
}

export function StatusPill({
  label,
  tone,
  scenario,
  billingStatus,
  ticketPriority,
  actionStatus,
  pulse = false,
  className,
}: StatusPillProps) {
  let resolvedLabel = label ?? 'UNKNOWN';
  let resolvedTone: NocTone = tone ?? 'slate';

  if (scenario) {
    const mapped = SCENARIO_STATUS_MAP[scenario];
    resolvedLabel = label ?? mapped?.label ?? scenario.toUpperCase();
    resolvedTone = tone ?? mapped?.tone ?? 'slate';
  } else if (billingStatus) {
    const mapped = BILLING_STATUS_MAP[billingStatus];
    resolvedLabel = label ?? mapped?.label ?? billingStatus.toUpperCase();
    resolvedTone = tone ?? mapped?.tone ?? 'slate';
  } else if (ticketPriority) {
    const mapped = TICKET_PRIORITY_MAP[ticketPriority];
    resolvedLabel = label ?? mapped?.label ?? ticketPriority.toUpperCase();
    resolvedTone = tone ?? mapped?.tone ?? 'slate';
  } else if (actionStatus) {
    const mapped = ACTION_STATUS_MAP[actionStatus];
    resolvedLabel = label ?? mapped?.label ?? actionStatus.toUpperCase();
    resolvedTone = tone ?? mapped?.tone ?? 'slate';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap',
        TONE_BADGE_CLASSES[resolvedTone],
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          TONE_DOT_CLASSES[resolvedTone],
          pulse && 'animate-pulse'
        )}
        aria-hidden="true"
      />
      <span>{resolvedLabel}</span>
    </span>
  );
}
