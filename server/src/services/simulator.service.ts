import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { customers, networkStates, packages } from '../db/schema.js';
import type { BillingStatus, OpticalStatus, PppoeStatus, ScenarioTag } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';

interface ScenarioPreset {
  billingStatus: BillingStatus;
  pppoeStatus: PppoeStatus;
  opticalStatus: OpticalStatus;
  rxPowerDbm: string | null;
  ontRamUsagePct: number;
  currentTrafficMbps: (speedMbps: number) => string;
  uptimeSeconds: number;
}

const SCENARIO_PRESETS: Record<ScenarioTag, ScenarioPreset> = {
  normal: {
    billingStatus: 'paid',
    pppoeStatus: 'online',
    opticalStatus: 'online',
    rxPowerDbm: '-19.80',
    ontRamUsagePct: 38,
    currentTrafficMbps: (speed) => (speed * 0.45).toFixed(2),
    uptimeSeconds: 432100,
  },
  isolated: {
    billingStatus: 'isolated',
    pppoeStatus: 'offline',
    opticalStatus: 'online',
    rxPowerDbm: '-20.30',
    ontRamUsagePct: 35,
    currentTrafficMbps: () => '0.00',
    uptimeSeconds: 0,
  },
  pppoe_stuck: {
    billingStatus: 'paid',
    pppoeStatus: 'stuck',
    opticalStatus: 'online',
    rxPowerDbm: '-21.20',
    ontRamUsagePct: 46,
    currentTrafficMbps: () => '0.00',
    uptimeSeconds: 362100,
  },
  ont_hang: {
    billingStatus: 'paid',
    pppoeStatus: 'online',
    opticalStatus: 'online',
    rxPowerDbm: '-20.50',
    ontRamUsagePct: 95,
    currentTrafficMbps: () => '1.10',
    uptimeSeconds: 2592000,
  },
  high_attenuation: {
    billingStatus: 'paid',
    pppoeStatus: 'online',
    opticalStatus: 'online',
    rxPowerDbm: '-29.40',
    ontRamUsagePct: 43,
    currentTrafficMbps: () => '2.80',
    uptimeSeconds: 14200,
  },
  los: {
    billingStatus: 'paid',
    pppoeStatus: 'offline',
    opticalStatus: 'los',
    rxPowerDbm: '-40.00',
    ontRamUsagePct: 28,
    currentTrafficMbps: () => '0.00',
    uptimeSeconds: 0,
  },
  dying_gasp: {
    billingStatus: 'paid',
    pppoeStatus: 'offline',
    opticalStatus: 'dying_gasp',
    rxPowerDbm: null,
    ontRamUsagePct: 0,
    currentTrafficMbps: () => '0.00',
    uptimeSeconds: 0,
  },
  bandwidth_full: {
    billingStatus: 'paid',
    pppoeStatus: 'online',
    opticalStatus: 'online',
    rxPowerDbm: '-19.80',
    ontRamUsagePct: 68,
    currentTrafficMbps: (speed) => speed.toFixed(2),
    uptimeSeconds: 345600,
  },
  offline: {
    billingStatus: 'paid',
    pppoeStatus: 'offline',
    opticalStatus: 'online',
    rxPowerDbm: '-19.80',
    ontRamUsagePct: 40,
    currentTrafficMbps: () => '0.00',
    uptimeSeconds: 0,
  },
};

export async function applyCustomerScenario(customerId: string, scenario: ScenarioTag) {
  const rows = await db
    .select({
      customer: customers,
      pkg: packages,
    })
    .from(customers)
    .innerJoin(packages, eq(customers.packageId, packages.id))
    .where(eq(customers.id, customerId))
    .limit(1);

  if (rows.length === 0) {
    throw new AppError('Pelanggan tidak ditemukan.', 404);
  }

  const { pkg } = rows[0];
  const preset = SCENARIO_PRESETS[scenario];
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const [updatedCustomer] = await tx
      .update(customers)
      .set({
        billingStatus: preset.billingStatus,
      })
      .where(eq(customers.id, customerId))
      .returning();

    const [updatedState] = await tx
      .update(networkStates)
      .set({
        pppoeStatus: preset.pppoeStatus,
        opticalStatus: preset.opticalStatus,
        rxPowerDbm: preset.rxPowerDbm,
        ontRamUsagePct: preset.ontRamUsagePct,
        currentTrafficMbps: preset.currentTrafficMbps(pkg.speedMbps),
        uptimeSeconds: preset.uptimeSeconds,
        scenarioTag: scenario,
        updatedAt: now,
      })
      .where(eq(networkStates.customerId, customerId))
      .returning();

    return {
      ...updatedCustomer,
      package: pkg,
      networkState: updatedState,
    };
  });

  return result;
}
