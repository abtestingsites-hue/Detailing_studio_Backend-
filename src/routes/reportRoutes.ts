import { Router, Request, Response } from 'express';
import { DailyReportService } from '../services/dailyReportService';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';

const router = Router();
router.use(authenticateToken);
router.use(requirePermission('reports.dashboard.read', 'reports.financial.view', 'reports.hr.view', 'reports.inventory.view', 'reports.sales.view'));

/**
 * GET /api/reports/daily-digest
 * Retrieve executive daily digest for a specific date (defaults to today)
 */
router.get('/daily-digest', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || '1';
    const dateParam = req.query.date as string;
    const digest = await DailyReportService.getDailyDigest(tenantId, dateParam);
    res.json({ success: true, digest });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/reports/generate-daily
 * Force re-generation of daily report metrics
 */
router.post('/generate-daily', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || '1';
    const targetDate = req.body.date ? new Date(req.body.date) : new Date();
    const digest = await DailyReportService.generateDailyReport(tenantId, targetDate);
    res.json({ success: true, digest, message: 'Daily business report regenerated successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/reports/service-vs-product
 * Consolidated High-level Division Comparison for Executive Dashboard
 */
router.get('/service-vs-product', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || '1';

    const invoices = await prisma.invoice.findMany({
      where: { tenantId, status: { not: 'CANCELLED' } },
      select: {
        id: true,
        invoiceNumber: true,
        classification: true,
        totalAmount: true,
        balanceDue: true,
        status: true,
        createdAt: true,
      },
    });

    let serviceTotal = new Prisma.Decimal(0);
    let retailTotal = new Prisma.Decimal(0);
    let wholesaleTotal = new Prisma.Decimal(0);
    let serviceReceivables = new Prisma.Decimal(0);
    let productReceivables = new Prisma.Decimal(0);

    let serviceInvoicesCount = 0;
    let retailInvoicesCount = 0;
    let wholesaleInvoicesCount = 0;

    for (const inv of invoices) {
      if (inv.classification === 'PRODUCT_RETAIL') {
        retailTotal = retailTotal.add(inv.totalAmount);
        productReceivables = productReceivables.add(inv.balanceDue);
        retailInvoicesCount++;
      } else if (inv.classification === 'PRODUCT_WHOLESALE') {
        wholesaleTotal = wholesaleTotal.add(inv.totalAmount);
        productReceivables = productReceivables.add(inv.balanceDue);
        wholesaleInvoicesCount++;
      } else {
        // SERVICE
        serviceTotal = serviceTotal.add(inv.totalAmount);
        serviceReceivables = serviceReceivables.add(inv.balanceDue);
        serviceInvoicesCount++;
      }
    }

    const totalProductTotal = retailTotal.add(wholesaleTotal);
    const grandTotal = serviceTotal.add(totalProductTotal);

    res.json({
      success: true,
      summary: {
        service: {
          totalRevenue: Number(serviceTotal),
          invoicesCount: serviceInvoicesCount,
          pendingReceivables: Number(serviceReceivables),
          revenueSharePercent: grandTotal.isPositive()
            ? Math.round(Number(serviceTotal.mul(100).div(grandTotal)))
            : 0,
        },
        product: {
          totalRevenue: Number(totalProductTotal),
          retailRevenue: Number(retailTotal),
          wholesaleRevenue: Number(wholesaleTotal),
          invoicesCount: retailInvoicesCount + wholesaleInvoicesCount,
          pendingReceivables: Number(productReceivables),
          revenueSharePercent: grandTotal.isPositive()
            ? Math.round(Number(totalProductTotal.mul(100).div(grandTotal)))
            : 0,
        },
        consolidated: {
          grandRevenue: Number(grandTotal),
          totalReceivables: Number(serviceReceivables.add(productReceivables)),
          totalInvoicesCount: invoices.length,
        },
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
