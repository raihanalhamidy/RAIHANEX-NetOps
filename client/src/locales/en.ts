import { auditEn } from './en/audit';
import { authEn } from './en/auth';
import { billingEn } from './en/billing';
import { commonEn } from './en/common';
import { copilotEn } from './en/copilot';
import { customersEn } from './en/customers';
import { dashboardEn } from './en/dashboard';
import { nocEn } from './en/noc';
import { settingsEn } from './en/settings';
import { ticketsEn } from './en/tickets';
import type { TranslationDict } from './id';

export const en: TranslationDict = {
  ...commonEn,
  ...billingEn,
  ...authEn,
  ...dashboardEn,
  ...copilotEn,
  ...nocEn,
  ...customersEn,
  ...ticketsEn,
  ...auditEn,
  ...settingsEn,
};
