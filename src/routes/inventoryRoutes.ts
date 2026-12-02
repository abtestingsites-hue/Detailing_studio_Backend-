import { Router, Request, Response } from 'express';
import { InventoryService } from '../services/inventoryService';
import { InventoryAnalyticsService } from '../services/inventoryAnalyticsService';
import { getDefaultTenantId } from '../middleware/tenant';
import { authenticateToken, requirePermission, requireBranchAccess } from '../middleware/auth';
import { prisma } from '../prisma';

const router = Router();
router.use(authenticateToken);
router.use(requireBranchAccess);
router.use(requirePermission('inventory.view', 'inventory.adjust', 'inventory.valuation.view'));

// GET all products with warehouse valuation metrics and alert states
router.get('/products', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category, brand, search, lowStock } = req.query;

    const result = await InventoryService.listProducts(tenantId, {
      category: category ? String(category) : undefined,
      brand: brand ? String(brand) : undefined,
      search: search ? String(search) : undefined,
      lowStock: lowStock === 'true',
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// CREATE new product SKU
router.post('/products', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const product = await InventoryService.createProduct(tenantId, req.body);
    return res.status(201).json(product);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GET inventory movement history
router.get('/movements', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { productId, type, movementType } = req.query;
    const where: any = { tenantId };
    if (productId) where.productId = String(productId);
    if (type) where.type = String(type);
    if (movementType) where.movementType = String(movementType);

    const movements = await prisma.inventoryMovement.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            brand: true,
            unit: true,
          },
        },
        jobCard: {
          select: {
            id: true,
            jobCardNumber: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });

    return res.json(movements);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST physical stock adjustment / correction / damage
router.post('/adjustments', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const userId = (req as any).user?.id;
    const result = await InventoryService.adjustStock(tenantId, {
      ...req.body,
      userId,
    });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GET active or resolved stock alerts
router.get('/alerts', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status } = req.query;
    const alerts = await InventoryService.listStockAlerts(
      tenantId,
      (status as any) || 'ACTIVE'
    );
    return res.json(alerts);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH acknowledge or resolve an alert
router.patch('/alerts/:id/status', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { status } = req.body;
    if (!['ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ error: 'Status must be ACKNOWLEDGED or RESOLVED' });
    }
    const updated = await InventoryService.updateAlertStatus(tenantId, id, status);
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GET stock alert rules
router.get('/alerts/rules', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const rules = await InventoryService.listAlertRules(tenantId);
    return res.json(rules);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST create or update stock alert rule
router.post('/alerts/rules', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const rule = await InventoryService.upsertAlertRule(tenantId, req.body);
    return res.json(rule);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GOODS RECEIPT for Purchase Order
router.post('/purchase-orders/:id/receive', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const updatedPo = await InventoryService.receivePurchaseOrder(tenantId, id);
    return res.json({ success: true, purchaseOrder: updatedPo });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GET Expiry Risk Analysis & FEFO Queues
router.get('/intelligence/expiry', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const result = await InventoryAnalyticsService.getExpiryIntelligence(tenantId);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET Dead Stock Intelligence
router.get('/intelligence/dead-stock', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const result = await InventoryAnalyticsService.getDeadStockIntelligence(tenantId);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET Automated Reorder Recommendations
router.get('/intelligence/reorder-recommendations', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const result = await InventoryAnalyticsService.getReorderRecommendations(tenantId);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
