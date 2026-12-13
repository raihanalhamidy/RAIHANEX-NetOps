import { authEn } from './en/auth';
import { billingEn } from './en/billing';
import { commonEn } from './en/common';
import { copilotEn } from './en/copilot';
import { dashboardEn } from './en/dashboard';
import { nocEn } from './en/noc';
import type { TranslationDict } from './id';

export const en: TranslationDict = {
  ...commonEn,
  ...billingEn,
  ...authEn,
  ...dashboardEn,
  ...copilotEn,
  ...nocEn,
};
