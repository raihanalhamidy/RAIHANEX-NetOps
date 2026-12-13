import type { Locale } from '@/contexts/I18nContext';
import type {
  ActionStatus,
  BillingStatus,
  OpticalStatus,
  ScenarioTag,
  TicketPriority,
} from '@/types/netops';

export type NocTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate' | 'crimson';

export const TONE_BADGE_CLASSES: Record<NocTone, string> = {
  emerald: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
  amber: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
  rose: 'border-rose-500/30 bg-rose-500/15 text-rose-400',
  sky: 'border-accent/35 bg-accent/15 text-accent-soft',
  violet: 'border-violet-500/30 bg-violet-500/15 text-violet-400',
  slate: 'border-white/10 bg-white/[0.06] text-zinc-300',
  crimson: 'border-accent/35 bg-accent/15 text-accent-soft',
};

export const TONE_DOT_CLASSES: Record<NocTone, string> = {
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  sky: 'bg-accent-soft',
  violet: 'bg-violet-400',
  slate: 'bg-zinc-400',
  crimson: 'bg-accent-soft',
};

export const TONE_TEXT_CLASSES: Record<NocTone, string> = {
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  sky: 'text-accent-soft',
  violet: 'text-violet-400',
  slate: 'text-zinc-400',
  crimson: 'text-accent-soft',
};

export const TONE_BAR_CLASSES: Record<NocTone, string> = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-accent',
  violet: 'bg-violet-500',
  slate: 'bg-zinc-500',
  crimson: 'bg-accent',
};

export const TONE_HEX_COLORS: Record<NocTone, string> = {
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  sky: '#c81e2b',
  violet: '#8b5cf6',
  slate: '#71717a',
  crimson: '#c81e2b',
};

/** Ambang batas daya optik FTTH (dBm) */
export const RX_POWER_THRESHOLDS = {
  normalMinDbm: -25,
  warningMinDbm: -27,
  losMaxDbm: -35,
} as const;

/** Ambang batas penggunaan RAM ONT (%) */
export const ONT_RAM_THRESHOLDS = {
  elevatedMinPct: 70,
  criticalMinPct: 85,
} as const;

export interface RxPowerEvaluation {
  numeric: number | null;
  tone: NocTone;
  shortLabel: 'OK' | 'WARN' | 'HIGH RX' | 'LOS' | 'DYING GASP';
  isLos: boolean;
}

export function evaluateRxPower(
  value: number | string | null | undefined,
  opticalStatus?: OpticalStatus
): RxPowerEvaluation {
  const parsed =
    value === null || value === undefined || value === ''
      ? null
      : Number.isFinite(Number(value))
        ? Number(value)
        : null;

  if (opticalStatus === 'los') {
    return { numeric: parsed, tone: 'rose', shortLabel: 'LOS', isLos: true };
  }
  if (opticalStatus === 'dying_gasp') {
    return { numeric: parsed, tone: 'amber', shortLabel: 'DYING GASP', isLos: false };
  }
  if (parsed === null || parsed <= RX_POWER_THRESHOLDS.losMaxDbm) {
    return { numeric: parsed, tone: 'rose', shortLabel: 'LOS', isLos: true };
  }
  if (parsed <= RX_POWER_THRESHOLDS.warningMinDbm) {
    return { numeric: parsed, tone: 'rose', shortLabel: 'HIGH RX', isLos: false };
  }
  if (parsed <= RX_POWER_THRESHOLDS.normalMinDbm) {
    return { numeric: parsed, tone: 'amber', shortLabel: 'WARN', isLos: false };
  }
  return { numeric: parsed, tone: 'emerald', shortLabel: 'OK', isLos: false };
}

export interface RamEvaluation {
  pct: number;
  tone: NocTone;
  statusLabel: 'OK' | 'HIGH' | 'HANG';
}

export function evaluateRamUsage(pct: number): RamEvaluation {
  const clamped = Number.isFinite(pct) ? Math.min(100, Math.max(0, Math.round(pct))) : 0;
  if (clamped >= ONT_RAM_THRESHOLDS.criticalMinPct) {
    return { pct: clamped, tone: 'rose', statusLabel: 'HANG' };
  }
  if (clamped >= ONT_RAM_THRESHOLDS.elevatedMinPct) {
    return { pct: clamped, tone: 'amber', statusLabel: 'HIGH' };
  }
  return { pct: clamped, tone: 'emerald', statusLabel: 'OK' };
}

export function formatRxPower(
  value: number | string | null | undefined,
  decimals = 1
): string {
  if (value === null || value === undefined || value === '') return 'N/A';
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(decimals)} dBm` : 'N/A';
}

export function formatUptimeCompact(seconds: number, locale: Locale = 'id'): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0m';
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const dayUnit = locale === 'en' ? 'd' : 'h';
  const hourUnit = locale === 'en' ? 'h' : 'j';
  const secUnit = locale === 'en' ? 's' : 'd';

  if (days > 0) return `${days}${dayUnit} ${hours}${hourUnit}`;
  if (hours > 0) return `${hours}${hourUnit} ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${secs}${secUnit}`;
}

export function formatRelativeSeconds(
  date: string | Date | null | undefined,
  locale: Locale = 'id'
): string {
  if (!date) return '—';
  const timestamp = date instanceof Date ? date.getTime() : new Date(date).getTime();
  if (!Number.isFinite(timestamp)) return '—';

  const dayUnit = locale === 'en' ? 'd' : 'h';
  const hourUnit = locale === 'en' ? 'h' : 'j';
  const secUnit = locale === 'en' ? 's' : 'd';

  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}${secUnit}`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}${hourUnit}`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}${dayUnit}`;
}

export const SCENARIO_STATUS_MAP: Record<ScenarioTag, { label: string; tone: NocTone }> = {
  normal: { label: 'ONLINE', tone: 'emerald' },
  isolated: { label: 'ISOLIR', tone: 'violet' },
  pppoe_stuck: { label: 'STUCK', tone: 'amber' },
  ont_hang: { label: 'HANG', tone: 'rose' },
  high_attenuation: { label: 'HIGH RX', tone: 'rose' },
  los: { label: 'LOS', tone: 'rose' },
  dying_gasp: { label: 'POWER OFF', tone: 'amber' },
  bandwidth_full: { label: 'BW FULL', tone: 'amber' },
  offline: { label: 'OFFLINE', tone: 'slate' },
};

export const BILLING_STATUS_MAP: Record<BillingStatus, { label: string; tone: NocTone }> = {
  paid: { label: 'LUNAS', tone: 'emerald' },
  unpaid: { label: 'BELUM BAYAR', tone: 'amber' },
  isolated: { label: 'ISOLIR', tone: 'violet' },
};

export const TICKET_PRIORITY_MAP: Record<TicketPriority, { label: string; tone: NocTone }> = {
  low: { label: 'LOW', tone: 'slate' },
  medium: { label: 'MEDIUM', tone: 'crimson' },
  high: { label: 'HIGH', tone: 'amber' },
  critical: { label: 'CRITICAL', tone: 'rose' },
};

export const ACTION_STATUS_MAP: Record<ActionStatus, { label: string; tone: NocTone }> = {
  pending: { label: 'PENDING', tone: 'amber' },
  approved: { label: 'APPROVED', tone: 'crimson' },
  executed: { label: 'EXECUTED', tone: 'emerald' },
  rejected: { label: 'REJECTED', tone: 'rose' },
  failed: { label: 'FAILED', tone: 'rose' },
};

export function getScenarioChartColor(scenario: string): string {
  const mapped = SCENARIO_STATUS_MAP[scenario as ScenarioTag];
  return mapped ? TONE_HEX_COLORS[mapped.tone] : TONE_HEX_COLORS.crimson;
}

export function getScenarioShortLabel(scenario: string): string {
  const mapped = SCENARIO_STATUS_MAP[scenario as ScenarioTag];
  return mapped ? mapped.label : scenario.toUpperCase();
}
