import { Router } from 'express';
import {
  getActions,
  postApproveAction,
  postRejectAction,
} from '../controllers/action.controller.js';
import { getAuditLogs } from '../controllers/audit.controller.js';
import {
  getSessionMessages,
  getSessions,
  postChat,
  postSession,
  removeSession,
} from '../controllers/chat.controller.js';
import {
  getCustomerById,
  getCustomers,
  getPackages,
  patchCustomer,
  patchSimulatorScenario,
  postCustomer,
  postExecuteCustomerAction,
} from '../controllers/customer.controller.js';
import {
  getAlerts,
  getDashboard,
  getHealth,
  getSystemStatus,
  postSystemMode,
  postSystemSync,
  postTestConnection,
} from '../controllers/system.controller.js';
import { getTickets, patchTicket, postTicket } from '../controllers/ticket.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { authRouter } from './auth.routes.js';
import { billingRouter } from './billing.routes.js';

export const apiRouter = Router();

// Public Endpoints (Tanpa JWT)
apiRouter.get('/health', asyncHandler(getHealth));
apiRouter.use('/auth', authRouter);

// Proteksi JWT untuk seluruh route operasional /api/*
apiRouter.use(requireAuth);

// System & Dashboard
apiRouter.get('/dashboard/summary', asyncHandler(getDashboard));
apiRouter.get('/alerts', asyncHandler(getAlerts));
apiRouter.get('/system/status', asyncHandler(getSystemStatus));
apiRouter.post('/system/mode', requireRole('admin'), asyncHandler(postSystemMode));
apiRouter.post('/system/test-connection', asyncHandler(postTestConnection));
apiRouter.post('/system/sync', asyncHandler(postSystemSync));

// Packages, Customers & Simulator
apiRouter.get('/packages', asyncHandler(getPackages));
apiRouter.get('/customers', asyncHandler(getCustomers));
apiRouter.get('/customers/:id', asyncHandler(getCustomerById));
apiRouter.post('/customers', asyncHandler(postCustomer));
apiRouter.patch('/customers/:id', asyncHandler(patchCustomer));
apiRouter.post('/customers/:id/execute-action', asyncHandler(postExecuteCustomerAction));
apiRouter.patch('/simulator/:customerId/scenario', asyncHandler(patchSimulatorScenario));

// HITL Action Requests
apiRouter.get('/actions', asyncHandler(getActions));
apiRouter.post('/actions/:id/approve', asyncHandler(postApproveAction));
apiRouter.post('/actions/:id/reject', asyncHandler(postRejectAction));

// Tickets
apiRouter.get('/tickets', asyncHandler(getTickets));
apiRouter.post('/tickets', asyncHandler(postTicket));
apiRouter.patch('/tickets/:id', asyncHandler(patchTicket));

// Audit Logs
apiRouter.get('/audit-logs', asyncHandler(getAuditLogs));

// Billing & Auto-Isolir
apiRouter.use('/billing', billingRouter);

// AI Copilot Chat
apiRouter.get('/chat/sessions', asyncHandler(getSessions));
apiRouter.post('/chat/sessions', asyncHandler(postSession));
apiRouter.get('/chat/sessions/:id/messages', asyncHandler(getSessionMessages));
apiRouter.delete('/chat/sessions/:id', asyncHandler(removeSession));
apiRouter.post('/chat', asyncHandler(postChat));
