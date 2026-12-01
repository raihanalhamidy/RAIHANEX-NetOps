import type { BillingStatus, OpticalStatus, PppoeStatus, ScenarioTag } from '@/types/netops';
import { Badge, type BadgeVariant } from '../ui/Badge';

export function BillingBadge({ status }: { status: BillingStatus }) {
  const map: Record<BillingStatus, { label: string; variant: BadgeVariant }> = {
    paid: { label: 'Lunas', variant: 'emerald' },
    unpaid: { label: 'Belum Bayar', variant: 'amber' },
    isolated: { label: 'Terisolir', variant: 'amber' },
  };
  const item = map[status] ?? { label: status, variant: 'slate' };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function OpticalBadge({ status }: { status: OpticalStatus }) {
  const map: Record<OpticalStatus, { label: string; variant: BadgeVariant }> = {
    online: { label: 'Optik OK', variant: 'emerald' },
    los: { label: 'LOS', variant: 'rose' },
    dying_gasp: { label: 'Dying Gasp', variant: 'amber' },
  };
  const item = map[status] ?? { label: status, variant: 'slate' };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function PppoeBadge({ status }: { status: PppoeStatus }) {
  const map: Record<PppoeStatus, { label: string; variant: BadgeVariant }> = {
    online: { label: 'Online', variant: 'emerald' },
    offline: { label: 'Offline', variant: 'amber' },
    stuck: { label: 'Stuck', variant: 'rose' },
  };
  const item = map[status] ?? { label: status, variant: 'slate' };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function ScenarioBadge({ scenario }: { scenario: ScenarioTag }) {
  const map: Record<ScenarioTag, { label: string; variant: BadgeVariant }> = {
    normal: { label: 'Normal', variant: 'emerald' },
    isolated: { label: 'Isolated', variant: 'amber' },
    pppoe_stuck: { label: 'PPPoE Stuck', variant: 'rose' },
    ont_hang: { label: 'ONT Hang', variant: 'amber' },
    high_attenuation: { label: 'Redaman Tinggi', variant: 'rose' },
    los: { label: 'LOS', variant: 'rose' },
    dying_gasp: { label: 'Dying Gasp', variant: 'amber' },
    bandwidth_full: { label: 'BW Penuh', variant: 'amber' },
    offline: { label: 'PPPoE Offline', variant: 'amber' },
  };
  const item = map[scenario] ?? { label: scenario, variant: 'slate' };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
