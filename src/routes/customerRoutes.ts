import { Router, Request, Response } from 'express';
import { CustomerService } from '../services/customerService';
import { getDefaultTenantId } from '../middleware/tenant';

const router = Router();

// GET all customers with search and category filter
router.get('/customers', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { search, customerType } = req.query;

    const customers = await CustomerService.listCustomers(
      tenantId,
      search ? String(search) : undefined,
      customerType ? String(customerType) : undefined
    );

    return res.json(customers);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET single customer 360 profile
router.get('/customers/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const customer = await CustomerService.getCustomer360(tenantId, id);
    return res.json(customer);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// CREATE customer (with optional initial vehicle)
router.post('/customers', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const result = await CustomerService.createCustomer(tenantId, req.body);
    return res.status(201).json(result.customer);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// ADD vehicle to customer
router.post('/customers/:id/vehicles', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const vehicle = await CustomerService.addVehicle(tenantId, id, req.body);
    return res.status(201).json(vehicle);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// MERGE duplicate customers safely
router.post('/customers/merge', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { primaryCustomerId, secondaryCustomerId, reason } = req.body;

    if (!primaryCustomerId || !secondaryCustomerId) {
      return res.status(400).json({ error: 'primaryCustomerId and secondaryCustomerId are required' });
    }

    const result = await CustomerService.mergeCustomers(tenantId, primaryCustomerId, secondaryCustomerId, reason);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
