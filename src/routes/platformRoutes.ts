import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { requirePlatformSuperAdmin } from '../middleware/platformAuth';
import { platformAdminService } from '../services/platformAdminService';
import { subscriptionService } from '../services/subscriptionService';
import { prisma } from '../prisma';

const router = Router();

// Protect entire platform namespace with JWT auth and strict Super Admin role requirement
router.use(authenticateToken);
router.use(requirePlatformSuperAdmin);

/**
 * GET /api/platform/dashboard - Platform-wide executive KPI overview (MRR, ARR, Tenants)
 */
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const data = await platformAdminService.getDashboardMetrics();
    return res.json({ success: true, ...data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/platform/tenants - Search and list all tenants
 */
router.get('/tenants', async (req: Request, res: Response) => {
  try {
    const search = req.query.search as string;
    const status = req.query.status as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

    const result = await platformAdminService.getTenants({ search, status, limit, offset });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/platform/tenants/:id - Inspect tenant details and history
 */
router.get('/tenants/:id', async (req: Request, res: Response) => {
  try {
    const tenant = await platformAdminService.getTenantDetails(req.params.id);
    return res.json({ success: true, tenant });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/platform/tenants/:id/status - Change tenant status (ACTIVE, SUSPENDED, CANCELLED)
 */
router.put('/tenants/:id/status', async (req: Request, res: Response) => {
  try {
    const { status, reason = 'Platform administrator action' } = req.body;
    if (!status) return res.status(400).json({ success: false, error: 'Status is required' });

    const updated = await platformAdminService.updateTenantStatus(
      req.params.id,
      status,
      req.user!.id,
      reason
    );
    return res.json({ success: true, tenant: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/platform/tenants/:id/override - Override subscription / extend trial
 */
router.post('/tenants/:id/override', async (req: Request, res: Response) => {
  try {
    const { planCodeOrId, status, billingCycle, durationMonths, reason = 'Platform Admin Override' } = req.body;
    if (!planCodeOrId) return res.status(400).json({ success: false, error: 'planCodeOrId is required' });

    const updated = await platformAdminService.overrideSubscription(
      req.params.id,
      { planCodeOrId, status, billingCycle, durationMonths },
      req.user!.id,
      reason
    );
    return res.json({ success: true, subscription: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/platform/plans - Get all plans
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const plans = await subscriptionService.getPlans();
    return res.json({ success: true, plans });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/platform/plans - Create or update plan
 */
router.post('/plans', async (req: Request, res: Response) => {
  try {
    const { name, code, description, priceMonthly, priceYearly, maxBranches, maxTechnicians, maxStorageGb, aiQueriesPerMonth, features } = req.body;
    if (!name || !code || !priceMonthly) {
      return res.status(400).json({ success: false, error: 'Missing required plan fields.' });
    }

    const plan = await prisma.subscriptionPlan.upsert({
      where: { code },
      create: {
        name,
        code,
        description,
        priceMonthly,
        priceYearly,
        maxBranches: maxBranches || 1,
        maxTechnicians: maxTechnicians || 5,
        maxStorageGb: maxStorageGb || 10,
        aiQueriesPerMonth: aiQueriesPerMonth || 100,
        features: typeof features === 'string' ? features : JSON.stringify(features || []),
        active: true
      },
      update: {
        name,
        description,
        priceMonthly,
        priceYearly,
        maxBranches,
        maxTechnicians,
        maxStorageGb,
        aiQueriesPerMonth,
        features: typeof features === 'string' ? features : JSON.stringify(features || [])
      }
    });

    return res.json({ success: true, plan });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/platform/telemetry - System runtime telemetry & audits
 */
router.get('/telemetry', async (req: Request, res: Response) => {
  try {
    const telemetry = await platformAdminService.getTelemetry();
    return res.json({ success: true, ...telemetry });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/platform/leads - Platform Sales CRM Lead pipeline
 */
router.get('/leads', async (req: Request, res: Response) => {
  try {
    const { stage, search } = req.query;
    const where: any = {};
    if (stage) where.stage = String(stage);
    if (search) {
      where.OR = [
        { businessName: { contains: String(search), mode: 'insensitive' } },
        { contactPerson: { contains: String(search), mode: 'insensitive' } },
        { email: { contains: String(search), mode: 'insensitive' } },
        { phone: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const leads = await prisma.platformLead.findMany({
      where,
      include: {
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, leads });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/platform/leads - Create new commercial lead in Super Admin
 */
router.post('/leads', async (req: Request, res: Response) => {
  try {
    const {
      businessName,
      contactPerson,
      email,
      phone,
      city,
      state,
      businessCategory = 'DETAILING_STUDIO',
      branchCount = 1,
      employeeCount = 5,
      interestedPlan = 'BUSINESS',
      customRequirements,
      notes,
    } = req.body;

    if (!businessName || !contactPerson || !email || !phone) {
      return res.status(400).json({ success: false, error: 'Required lead fields missing' });
    }

    const lead = await prisma.platformLead.create({
      data: {
        businessName,
        contactPerson,
        email: email.toLowerCase().trim(),
        phone,
        city,
        state,
        businessCategory,
        branchCount: Number(branchCount),
        employeeCount: Number(employeeCount),
        interestedPlan,
        stage: 'NEW',
        customRequirements,
        notes,
        source: 'SUPER_ADMIN_MANUAL',
        activities: {
          create: {
            type: 'NOTE',
            title: 'Lead Created in Platform CRM',
            description: `Lead created by platform administrator ${req.user?.name}`,
            performedBy: req.user?.email,
          },
        },
      },
      include: { activities: true },
    });

    return res.status(201).json({ success: true, lead });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/platform/leads/:id/stage - Transition lead across sales pipeline
 */
router.patch('/leads/:id/stage', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { stage, notes } = req.body;

    const validStages = [
      'NEW',
      'QUALIFIED',
      'REQUIREMENTS_REVIEW',
      'PROPOSAL_SENT',
      'NEGOTIATION',
      'WON',
      'LOST',
    ];

    if (!stage || !validStages.includes(stage)) {
      return res.status(400).json({
        success: false,
        error: `Invalid stage. Must be one of: ${validStages.join(', ')}`,
      });
    }

    const existingLead = await prisma.platformLead.findUnique({ where: { id } });
    if (!existingLead) {
      return res.status(404).json({ success: false, error: 'Lead not found' });
    }

    const updated = await prisma.platformLead.update({
      where: { id },
      data: {
        stage,
        activities: {
          create: {
            type: 'STAGE_CHANGE',
            title: `Stage changed to ${stage}`,
            description: notes || `Lead moved from ${existingLead.stage} to ${stage} by ${req.user?.name}`,
            performedBy: req.user?.email,
          },
        },
      },
      include: { activities: { orderBy: { createdAt: 'desc' } } },
    });

    return res.json({ success: true, lead: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/platform/leads/:id/activity - Record notes, meetings, calls, proposals
 */
router.post('/leads/:id/activity', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { type = 'NOTE', title, description } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, error: 'Activity title is required' });
    }

    const activity = await prisma.platformSalesActivity.create({
      data: {
        leadId: id,
        type,
        title,
        description,
        performedBy: req.user?.email || 'SYSTEM',
      },
    });

    return res.status(201).json({ success: true, activity });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

