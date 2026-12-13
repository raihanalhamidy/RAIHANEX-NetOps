import { authId } from './id/auth';
import { billingId } from './id/billing';
import { commonId } from './id/common';
import { copilotId } from './id/copilot';
import { dashboardId } from './id/dashboard';
import { nocId } from './id/noc';

export const id = {
  ...commonId,
  ...billingId,
  ...authId,
  ...dashboardId,
  ...copilotId,
  ...nocId,
} as const;

export type TranslationKey = keyof typeof id;
export type TranslationDict = Record<TranslationKey, string>;
