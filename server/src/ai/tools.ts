import { createActionTools } from './tools/action.tools.js';
import { createBillingTools } from './tools/billing.tools.js';
import { createNetworkTools } from './tools/network.tools.js';

export function createNetopsTools(sessionId: string | null) {
  return {
    ...createNetworkTools(sessionId),
    ...createBillingTools(sessionId),
    ...createActionTools(sessionId),
  };
}
