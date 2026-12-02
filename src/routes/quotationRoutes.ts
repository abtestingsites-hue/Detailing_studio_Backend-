import { Router, Request, Response } from 'express';
import { QuotationService } from '../services/quotationService';
import { getDefaultTenantId } from '../middleware/tenant';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { prisma } from '../prisma';

const router = Router();

// Public routes must be registered before authenticateToken
router.get('/public/quote/:shareToken', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const quotation = await QuotationService.getQuotationByShareToken(shareToken);
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(404).json({ success: false, error: err.message });
  }
});

router.post('/public/quote/:shareToken/respond', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { action, comment } = req.body;
    if (action !== 'APPROVE' && action !== 'REJECT') {
      return res.status(400).json({ success: false, error: 'Action must be APPROVE or REJECT' });
    }
    const quotation = await QuotationService.respondByShareToken(shareToken, action, comment);
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// All operational quotation routes require JWT authentication
router.use(authenticateToken);

// GET quotation & POS analytics
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const branchId = req.query.branchId ? String(req.query.branchId) : undefined;
    const analytics = await QuotationService.getQuotationAnalytics(tenantId, branchId);
    return res.json({ success: true, analytics });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET all quotations (supports status, search, branchId)
router.get('/quotations', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, search, branchId } = req.query;

    const quotations = await QuotationService.listQuotations(tenantId, {
      status: status ? String(status) : undefined,
      search: search ? String(search) : undefined,
      branchId: branchId ? String(branchId) : undefined,
    });
    return res.json(quotations);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET single quotation by ID
router.get('/quotations/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const quotation = await QuotationService.getQuotationById(tenantId, req.params.id);
    return res.json(quotation);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// CREATE Service Quotation (legacy)
router.post('/quotations', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const quotation = await QuotationService.createQuotation(tenantId, req.body);
    return res.status(201).json(quotation);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// CREATE Unified POS Quotation (Products + Services, Draft or Generated)
router.post('/quotations/unified', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const createdBy = (req as any).user?.name || (req as any).user?.email || req.body.createdBy || 'POS Staff';
    const quotation = await QuotationService.createUnifiedQuotation(tenantId, {
      ...req.body,
      createdBy,
    });
    return res.status(201).json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// CREATE Product Quotation (Retail / Wholesale)
router.post('/quotations/product', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const quotation = await QuotationService.createProductQuotation(tenantId, req.body);
    return res.status(201).json(quotation);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// UPDATE Quotation
router.put('/quotations/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const quotation = await QuotationService.updateUnifiedQuotation(tenantId, req.params.id, {
      ...req.body,
      actor,
    });
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// DUPLICATE Quotation
router.post('/quotations/:id/duplicate', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const quotation = await QuotationService.duplicateQuotation(tenantId, req.params.id, actor);
    return res.status(201).json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// RECORD Share Attempt (PREPARED, SHARE_INITIATED, SENT, FAILED)
router.post('/quotations/:id/share', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const quotation = await QuotationService.recordShareAttempt(tenantId, req.params.id, {
      ...req.body,
      actor,
    });
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// APPROVE Quotation (Staff confirmation)
router.post('/quotations/:id/approve', requirePermission('quotations.approve', 'pos.convert_invoice'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || req.body.actor || 'Authorized Staff';
    const quotation = await QuotationService.approveQuotation(tenantId, req.params.id, {
      method: req.body.method,
      notes: req.body.notes,
      actor,
    });
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// REJECT Quotation
router.post('/quotations/:id/reject', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const quotation = await QuotationService.rejectQuotation(tenantId, req.params.id, {
      reason: req.body.reason,
      actor,
    });
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// CANCEL Quotation
router.post('/quotations/:id/cancel', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const quotation = await QuotationService.cancelQuotation(tenantId, req.params.id, {
      reason: req.body.reason,
      actor,
    });
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// SAVE PDF URL on Quotation
router.post('/quotations/:id/pdf', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { pdfUrl } = req.body;
    const quotation = await prisma.quotation.updateMany({
      where: { id: req.params.id, tenantId },
      data: { pdfUrl },
    });
    return res.json({ success: true, updated: quotation.count });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// CONVERT Quotation to Active Floor Job Card
router.post('/quotations/:id/convert-to-jobcard', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const jobCard = await QuotationService.convertToJobCard(tenantId, id, req.body);
    return res.status(201).json(jobCard);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// CONVERT Quotation to Tax Invoice (Atomic & Idempotent)
router.post('/quotations/:id/convert-to-invoice', requirePermission('pos.convert_invoice', 'quotations.approve', 'billing.invoices.create'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const actor = (req as any).user?.name || (req as any).user?.email || 'POS Staff';
    const userRole = (req as any).user?.role || 'OWNER';
    const adminOverride = Boolean(req.body.adminOverride) && ['OWNER', 'ADMIN', 'SUPER_ADMIN', 'PLATFORM_SUPER_ADMIN'].includes(userRole);

    const invoice = await QuotationService.convertQuotationToProductInvoice(tenantId, id, {
      payment: req.body.payment,
      adminOverride,
      actor,
    });
    return res.status(201).json({ success: true, invoice });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// GET Public Quotation by Share Token (for Customer Tracking & WhatsApp Links)
router.get('/public/quote/:shareToken', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const quotation = await QuotationService.getQuotationByShareToken(shareToken);
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(404).json({ success: false, error: err.message });
  }
});

// POST Public Customer Approval or Rejection by Share Token
router.post('/public/quote/:shareToken/respond', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { action, comment } = req.body;
    if (action !== 'APPROVE' && action !== 'REJECT') {
      return res.status(400).json({ success: false, error: 'Action must be APPROVE or REJECT' });
    }
    const quotation = await QuotationService.respondByShareToken(shareToken, action, comment);
    return res.json({ success: true, quotation });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

export default router;
