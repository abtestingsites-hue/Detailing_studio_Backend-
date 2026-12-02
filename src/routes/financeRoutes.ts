import { Router, Request, Response } from 'express';
import { FinanceService } from '../services/financeService';
import { getDefaultTenantId } from '../middleware/tenant';
import { authenticateToken, requirePermission, requireBranchAccess } from '../middleware/auth';
import { prisma } from '../prisma';

const router = Router();
router.use(authenticateToken);
router.use(requireBranchAccess);

// GET financial metrics (single source of truth)
router.get('/metrics', requirePermission('finance.view', 'billing.invoices.view', 'reports.financial.view'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { branchId, startDate, endDate } = req.query;

    const metrics = await FinanceService.calculateFinancialMetrics(tenantId, {
      branchId: branchId ? String(branchId) : undefined,
      startDate: startDate ? new Date(String(startDate)) : undefined,
      endDate: endDate ? new Date(String(endDate)) : undefined,
    });

    return res.json({ success: true, metrics });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET all invoices
router.get('/invoices', requirePermission('billing.invoices.view', 'finance.view', 'pos.view'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, customerId, branchId } = req.query;

    const result = await FinanceService.listInvoices(tenantId, {
      status: status ? String(status) : undefined,
      customerId: customerId ? String(customerId) : undefined,
      branchId: branchId ? String(branchId) : undefined,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GENERATE GST Invoice from Job Card
router.post('/invoices/generate-from-jobcard', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const invoice = await FinanceService.generateInvoice(tenantId, req.body);
    return res.status(201).json(invoice);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GENERATE Fast POS Product Invoice (Retail / Wholesale with automatic inventory deduction)
router.post('/invoices/product-pos', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const invoice = await FinanceService.generateProductInvoice(tenantId, req.body);
    return res.status(201).json({ success: true, invoice });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// RECORD payment
router.post('/invoices/:id/payments', requirePermission('billing.payments.record', 'pos.payment.record'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const result = await FinanceService.recordPayment(tenantId, id, req.body);
    return res.status(201).json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// CANCEL Invoice
router.post('/invoices/:id/cancel', requirePermission('billing.invoices.cancel'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { reason } = req.body;
    const authorizedUser = (req as any).user?.email || 'admin@autostudio360.com';

    const result = await FinanceService.cancelInvoice(tenantId, id, reason || 'Customer cancellation', authorizedUser);
    return res.json({ success: true, invoice: result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// REFUND Payment
router.post('/payments/:id/refund', requirePermission('billing.refunds.approve'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { amount, reason } = req.body;
    const authorizedUser = (req as any).user?.email || 'admin@autostudio360.com';

    if (!amount) return res.status(400).json({ error: 'Refund amount required' });

    const result = await FinanceService.refundPayment(tenantId, id, amount, reason || 'Customer requested refund', authorizedUser);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// ACCOUNTING ADJUSTMENTS
router.get('/adjustments', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { branchId, approvalStatus } = req.query;

    const adjustments = await FinanceService.listAdjustments(tenantId, {
      branchId: branchId ? String(branchId) : undefined,
      approvalStatus: approvalStatus ? String(approvalStatus) : undefined,
    });
    return res.json({ success: true, adjustments });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/adjustments', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { amount, adjustmentType, reason, supportingReference, branchId } = req.body;
    const authorizedUser = (req as any).user?.email || 'admin@autostudio360.com';

    if (!amount || !adjustmentType || !reason) {
      return res.status(400).json({ error: 'amount, adjustmentType, and reason are required' });
    }

    const adjustment = await FinanceService.createAdjustment(tenantId, {
      amount,
      adjustmentType,
      reason,
      supportingReference,
      authorizedUser,
      branchId,
      approvalStatus: 'APPROVED',
    });

    return res.status(201).json({ success: true, adjustment });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// EXPENSES
router.get('/expenses', requirePermission('finance.view', 'finance.expenses.manage'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category, branchId } = req.query;
    const where: any = { tenantId };
    if (category) where.category = String(category);
    if (branchId) where.branchId = String(branchId);

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { date: 'desc' },
    });
    return res.json(expenses);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/expenses', requirePermission('finance.expenses.manage'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { title, category, amount, paymentMethod, vendor, notes, branchId } = req.body;
    if (!title || !category || !amount) {
      return res.status(400).json({ error: 'Title, category, and amount are required' });
    }

    const expense = await prisma.expense.create({
      data: {
        tenantId,
        branchId: branchId || null,
        title,
        category,
        amount: parseFloat(amount),
        paymentMethod: paymentMethod || 'BANK_TRANSFER',
        vendor: vendor || null,
        notes: notes || null,
      },
    });
    return res.status(201).json(expense);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
