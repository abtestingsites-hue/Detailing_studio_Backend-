import { Router, Request, Response } from 'express';
import { VendorService } from '../services/vendorService';
import { getDefaultTenantId } from '../middleware/tenant';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { prisma } from '../prisma';

const router = Router();
router.use(authenticateToken);
router.use(requirePermission('vendors.view', 'vendors.create', 'vendors.grn.create', 'vendors.payments.manage'));

// VENDORS / SUPPLIERS
router.get('/suppliers', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const vendors = await VendorService.listVendors(tenantId);
    return res.json(vendors);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/suppliers', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const vendor = await VendorService.createVendor(tenantId, req.body);
    return res.status(201).json(vendor);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// PURCHASE ORDERS
router.get('/purchase-orders', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const pos = await VendorService.listPurchaseOrders(tenantId);
    return res.json(pos);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/purchase-orders', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const po = await VendorService.createPurchaseOrder(tenantId, req.body);
    return res.status(201).json(po);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GOODS RECEIPT NOTES (GRN)
router.post('/goods-receipts', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const grn = await VendorService.createGoodsReceipt(tenantId, req.body);
    return res.status(201).json({ success: true, goodsReceipt: grn });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

router.get('/goods-receipts', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const grns = await prisma.goodsReceipt.findMany({
      where: { tenantId },
      include: {
        vendor: true,
        purchaseOrder: true,
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(grns);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PURCHASE BILLS
router.get('/purchase-bills', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const bills = await VendorService.listPurchaseBills(tenantId);
    return res.json(bills);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/purchase-bills', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const bill = await VendorService.createPurchaseBill(tenantId, req.body);
    return res.status(201).json(bill);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// VENDOR PAYMENTS
router.post('/payments', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const payment = await VendorService.recordVendorPayment(tenantId, req.body);
    return res.status(201).json({ success: true, payment });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
