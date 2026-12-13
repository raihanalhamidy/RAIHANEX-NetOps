import { auditId } from './id/audit';
import { authId } from './id/auth';
import { billingId } from './id/billing';
import { commonId } from './id/common';
import { copilotId } from './id/copilot';
import { customersId } from './id/customers';
import { dashboardId } from './id/dashboard';
import { nocId } from './id/noc';
import { settingsId } from './id/settings';
import { ticketsId } from './id/tickets';

export const id = {
  ...commonId,
  ...billingId,
  ...authId,
  ...dashboardId,
  ...copilotId,
  ...nocId,
  ...customersId,
  ...ticketsId,
  ...auditId,
  ...settingsId,
} as const;

export type TranslationKey = keyof typeof id;
export type TranslationDict = Record<TranslationKey, string>;
