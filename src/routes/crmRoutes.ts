import { Router, Request, Response } from 'express';
import { CRMService } from '../services/crmService';
import { getDefaultTenantId } from '../middleware/tenant';

const router = Router();

// GET all leads with optional filtering
router.get('/leads', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, source, priority, search } = req.query;

    const leads = await CRMService.listLeads(tenantId, {
      status: status ? String(status) : undefined,
      source: source ? String(source) : undefined,
      priority: priority ? String(priority) : undefined,
      search: search ? String(search) : undefined,
    });

    return res.json(leads);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET CRM sales conversion performance metrics
router.get('/leads/analytics/performance', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const performance = await CRMService.getSalesPerformance(tenantId);
    return res.json(performance);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET single lead detail workspace
router.get('/leads/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const lead = await CRMService.getLeadById(tenantId, id);
    return res.json(lead);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// CREATE lead with duplicate detection
router.post('/leads', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const result = await CRMService.createLead(tenantId, req.body);
    return res.status(201).json(result.lead);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// UPDATE lead details
router.put('/leads/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const updated = await CRMService.updateLead(tenantId, id, req.body);
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// UPDATE lead status (Kanban drag-and-drop or status changer)
router.patch('/leads/:id/status', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { status, lostReason, author } = req.body;

    const updated = await CRMService.updateLeadStatus(tenantId, id, status, lostReason, author);
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// ADD communication or note activity to Lead Timeline
router.post('/leads/:id/activity', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const activity = await CRMService.addActivity(tenantId, id, req.body);
    return res.status(201).json(activity);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// CONVERT lead to Customer & Vehicle (transactional)
router.post('/leads/:id/convert', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const result = await CRMService.convertLeadToCustomer(tenantId, id);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
