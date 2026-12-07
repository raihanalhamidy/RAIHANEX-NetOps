import { env } from '../utils/env.js';
import {
  runOverdueAutoIsolate,
  type RunOverdueAutoIsolateResult,
} from './billing.service.js';

let autoIsolateTimer: NodeJS.Timeout | null = null;
let autoIsolateInFlight: Promise<RunOverdueAutoIsolateResult> | null = null;
let lastAutoIsolateResult: RunOverdueAutoIsolateResult | null = null;

export function getLastAutoIsolateResult(): RunOverdueAutoIsolateResult | null {
  return lastAutoIsolateResult;
}

export async function triggerAutoIsolateCheck(
  actor = 'billing-scheduler'
): Promise<RunOverdueAutoIsolateResult> {
  if (autoIsolateInFlight) {
    return autoIsolateInFlight;
  }

  autoIsolateInFlight = (async () => {
    try {
      const result = await runOverdueAutoIsolate({ actor });
      lastAutoIsolateResult = result;
      return result;
    } finally {
      autoIsolateInFlight = null;
    }
  })();

  return autoIsolateInFlight;
}

export function startBillingScheduler(): void {
  if (!env.BILLING_AUTO_ISOLATE_ENABLED) {
    console.log('[BillingScheduler] Auto-isolir dinonaktifkan (BILLING_AUTO_ISOLATE_ENABLED=false).');
    return;
  }

  if (autoIsolateTimer) {
    return;
  }

  const intervalMs = env.BILLING_AUTO_ISOLATE_INTERVAL_MS;

  void triggerAutoIsolateCheck('billing-scheduler').catch((error: unknown) => {
    console.warn(
      '[BillingScheduler] Pengecekan awal auto-isolir gagal:',
      error instanceof Error ? error.message : error
    );
  });

  autoIsolateTimer = setInterval(() => {
    void triggerAutoIsolateCheck('billing-scheduler').catch((error: unknown) => {
      console.warn(
        '[BillingScheduler] Pengecekan periodik auto-isolir gagal:',
        error instanceof Error ? error.message : error
      );
    });
  }, intervalMs);

  console.log(
    `[BillingScheduler] Auto-isolir aktif (interval: ${Math.round(intervalMs / 1000)} detik).`
  );
}

export function stopBillingScheduler(): void {
  if (autoIsolateTimer) {
    clearInterval(autoIsolateTimer);
    autoIsolateTimer = null;
  }
}
