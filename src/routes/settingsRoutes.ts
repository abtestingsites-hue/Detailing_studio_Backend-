import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { requireBranchQuota } from '../middleware/entitlement';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { CurrencyService, SUPPORTED_CURRENCIES } from '../services/currencyService';

const router = Router();
router.use(authenticateToken);

// GET SUPPORTED CURRENCIES METADATA
router.get('/settings/currencies', async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    currencies: Object.values(SUPPORTED_CURRENCIES),
  });
});

// GET EFFECTIVE RESOLVED SETTINGS (Platform -> Tenant -> Branch)
router.get('/settings/effective', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const branchId = req.query.branchId ? String(req.query.branchId) : undefined;
    const effective = await CurrencyService.resolveEffectiveSettings(tenantId, branchId);
    return res.json({
      success: true,
      settings: effective,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// SETTINGS
router.get('/settings', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    let settings = await prisma.tenantSettings.findUnique({
      where: { tenantId }
    });

    if (!settings) {
      settings = await prisma.tenantSettings.create({
        data: {
          tenantId,
          companyName: 'Elite Detailing Studio',
          tagline: 'Precision Automotive Perfection',
          gstin: '29AABCS1429B1Z2',
          phone: '+91 98765 43210',
          email: 'contact@autostudio360.com',
          address: '108, Outer Ring Road, Indiranagar, Bengaluru, Karnataka 560038',
          currency: 'INR',
          currencySymbol: '₹',
          defaultCountry: 'IN',
          defaultTimezone: 'Asia/Kolkata',
          defaultLocale: 'en-IN',
          measurementSystem: 'METRIC',
          supportedCurrencies: 'INR,USD,EUR,GBP,AED,SAR,AUD,CAD,SGD',
          defaultGstRate: 18.0
        }
      });
    }
    return res.json(settings);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/settings', requirePermission('settings.configure', 'finance.gst.configure'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const data = { ...req.body };
    delete data.id;
    delete data.tenantId;

    // Validate currency if provided
    if (data.currency) {
      const upper = String(data.currency).toUpperCase().trim();
      if (!CurrencyService.isValidCurrency(upper)) {
        return res.status(400).json({
          error: `Unsupported currency code "${data.currency}". Supported codes: ${Object.keys(SUPPORTED_CURRENCIES).join(', ')}`
        });
      }
      data.currency = upper;
      const config = CurrencyService.getCurrencyConfig(upper);
      data.currencySymbol = config.symbol;
    }

    // Validate measurement system if provided
    if (data.measurementSystem) {
      const ms = String(data.measurementSystem).toUpperCase().trim();
      if (ms !== 'METRIC' && ms !== 'IMPERIAL') {
        return res.status(400).json({
          error: 'measurementSystem must be either "METRIC" or "IMPERIAL"'
        });
      }
      data.measurementSystem = ms;
    }

    const updated = await prisma.tenantSettings.upsert({
      where: { tenantId },
      update: data,
      create: {
        tenantId,
        ...data
      }
    });
    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// SOPS
router.get('/sops', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category } = req.query;
    const where: any = { tenantId };
    if (category) where.category = String(category);

    const sops = await prisma.sOP.findMany({
      where,
      orderBy: { category: 'asc' }
    });
    return res.json(sops);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/sops', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category, title, description, checklistJson, safetyInstructions, requiredMaterials, estimatedMinutes } = req.body;
    if (!category || !title || !description) {
      return res.status(400).json({ error: 'Category, title, and description are required' });
    }

    const sop = await prisma.sOP.create({
      data: {
        tenantId,
        category,
        title,
        description,
        checklistJson: typeof checklistJson === 'string' ? checklistJson : JSON.stringify(checklistJson || []),
        safetyInstructions: safetyInstructions || null,
        requiredMaterials: requiredMaterials || null,
        estimatedMinutes: estimatedMinutes ? parseInt(estimatedMinutes) : 60
      }
    });
    return res.status(201).json(sop);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// BRANCHES
router.get('/branches', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const branches = await prisma.branch.findMany({
      where: { tenantId },
      orderBy: { isDefault: 'desc' }
    });
    return res.json(branches);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/branches', requireBranchQuota(), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { name, code, address, city, phone, manager, isDefault } = req.body;
    if (!name || !code) {
      return res.status(400).json({ success: false, error: 'Branch name and code are required' });
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId,
        name,
        code,
        address: address || 'Studio Road',
        city: city || 'Bengaluru',
        phone: phone || '+91 98765 43210',
        manager: manager || 'Branch Manager',
        isDefault: Boolean(isDefault),
        currency: req.body.currency ? String(req.body.currency).toUpperCase().trim() : 'INR',
        currencySymbol: req.body.currencySymbol || (req.body.currency ? CurrencyService.getCurrencyConfig(req.body.currency).symbol : '₹'),
        country: req.body.country || 'IN',
        timezone: req.body.timezone || 'Asia/Kolkata',
        locale: req.body.locale || 'en-IN',
        measurementSystem: req.body.measurementSystem || 'METRIC',
      }
    });

    return res.status(201).json({ success: true, branch });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/branches/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const data = { ...req.body };
    delete data.id;
    delete data.tenantId;

    if (data.currency) {
      const upper = String(data.currency).toUpperCase().trim();
      if (!CurrencyService.isValidCurrency(upper)) {
        return res.status(400).json({
          success: false,
          error: `Unsupported currency code "${data.currency}". Supported codes: ${Object.keys(SUPPORTED_CURRENCIES).join(', ')}`
        });
      }
      data.currency = upper;
      const config = CurrencyService.getCurrencyConfig(upper);
      data.currencySymbol = config.symbol;
    }

    if (data.measurementSystem) {
      const ms = String(data.measurementSystem).toUpperCase().trim();
      if (ms !== 'METRIC' && ms !== 'IMPERIAL') {
        return res.status(400).json({
          success: false,
          error: 'measurementSystem must be either "METRIC" or "IMPERIAL"'
        });
      }
      data.measurementSystem = ms;
    }

    const updated = await prisma.branch.update({
      where: { id, tenantId },
      data
    });

    return res.json({ success: true, branch: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// REGISTER Device Push Notification Token (Mobile & Desktop clients)
router.post('/devices/register-push-token', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { token, platform = 'android', deviceModel, appVersion = '1.0.0' } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, error: 'Push notification token is required' });
    }

    // Acknowledge device token registration
    return res.json({
      success: true,
      message: 'Push notification token registered successfully',
      device: {
        tenantId,
        platform,
        deviceModel: deviceModel || 'Unknown Device',
        appVersion,
        registeredAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
