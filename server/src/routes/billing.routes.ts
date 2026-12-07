import { Router } from 'express';
import {
  deleteBillingPackage,
  getBillingPackages,
  getInvoices,
  getSummary,
  patchBillingPackage,
  patchCustomerDueDay,
  postBillingPackage,
  postExtendInvoice,
  postGenerateInvoices,
  postManualIsolateCustomer,
  postManualRestoreCustomer,
  postPayInvoice,
  postRunAutoIsolate,
  postVoidInvoice,
} from '../controllers/billing.controller.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

export const billingRouter = Router();

// Summary & Invoices
billingRouter.get('/summary', asyncHandler(getSummary));
billingRouter.get('/invoices', asyncHandler(getInvoices));
billingRouter.post(
  '/invoices/generate',
  requireRole('admin'),
  asyncHandler(postGenerateInvoices)
);
billingRouter.post('/invoices/:id/pay', asyncHandler(postPayInvoice));
billingRouter.post('/invoices/:id/extend', asyncHandler(postExtendInvoice));
billingRouter.post(
  '/invoices/:id/void',
  requireRole('admin'),
  asyncHandler(postVoidInvoice)
);

// Billing Packages
billingRouter.get('/packages', asyncHandler(getBillingPackages));
billingRouter.post('/packages', requireRole('admin'), asyncHandler(postBillingPackage));
billingRouter.patch('/packages/:id', requireRole('admin'), asyncHandler(patchBillingPackage));
billingRouter.delete('/packages/:id', requireRole('admin'), asyncHandler(deleteBillingPackage));

// Per-Customer Due Day & Manual Isolate/Restore
billingRouter.patch('/customers/:id/due-day', asyncHandler(patchCustomerDueDay));
billingRouter.post('/customers/:id/isolate', asyncHandler(postManualIsolateCustomer));
billingRouter.post('/customers/:id/restore', asyncHandler(postManualRestoreCustomer));

// Manual Trigger Auto-Isolir
billingRouter.post(
  '/run-auto-isolate',
  requireRole('admin'),
  asyncHandler(postRunAutoIsolate)
);
