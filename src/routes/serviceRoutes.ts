import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { PricingEngine, PricingCalculationInput } from '../services/PricingEngine';
import { Prisma } from '@prisma/client';

const router = Router();

// Helper to format service cleanly for JSON response
function formatService(s: any) {
  const base = Number(s.basePrice || 0);
  const labour = Number(s.labourCost || 0);
  const gst = Number(s.gstRate || 18);
  const subtotal = base + labour;
  const gstAmount = Math.round((subtotal * (gst / 100)) * 100) / 100;
  const grandTotal = subtotal + gstAmount;

  return {
    ...s,
    basePrice: base,
    labourCost: labour,
    gstRate: gst,
    subtotal,
    gstAmount,
    totalPrice: subtotal,
    grandTotal,
    benefits: s.benefits ? (typeof s.benefits === 'string' ? JSON.parse(s.benefits) : s.benefits) : [],
    processSteps: s.processSteps ? (typeof s.processSteps === 'string' ? JSON.parse(s.processSteps) : s.processSteps) : [],
    includedActivities: s.includedActivities ? (typeof s.includedActivities === 'string' ? JSON.parse(s.includedActivities) : s.includedActivities) : [],
    excludedActivities: s.excludedActivities ? (typeof s.excludedActivities === 'string' ? JSON.parse(s.excludedActivities) : s.excludedActivities) : [],
    brands: s.brands ? (typeof s.brands === 'string' ? JSON.parse(s.brands) : s.brands) : [],
    addons: s.addons ? (typeof s.addons === 'string' ? JSON.parse(s.addons) : s.addons) : [],
    gallery: s.gallery ? (typeof s.gallery === 'string' ? JSON.parse(s.gallery) : s.gallery) : [],
  };
}

// 1. GET all services (support both root `/` and `/services`)
const listServicesHandler = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category, applicableType, active, search } = req.query;
    const where: any = { tenantId };

    if (category && category !== 'ALL') {
      where.category = String(category);
    }
    if (applicableType && applicableType !== 'ALL') {
      where.applicableType = { in: [String(applicableType), 'ALL'] };
    }
    if (active !== undefined) {
      where.active = active === 'true';
    }
    if (search && String(search).trim()) {
      where.OR = [
        { name: { contains: String(search), mode: 'insensitive' } },
        { description: { contains: String(search), mode: 'insensitive' } },
        { serviceCode: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const services = await prisma.service.findMany({
      where,
      orderBy: [{ popular: 'desc' }, { name: 'asc' }],
    });

    return res.json(services.map(formatService));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

router.get('/', listServicesHandler);
router.get('/services', listServicesHandler);

// 2. GET single service by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const service = await prisma.service.findFirst({
      where: { id, tenantId },
    });

    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    return res.json(formatService(service));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 3. Centralized Pricing Calculation endpoint
router.post('/calculate-price', async (req: Request, res: Response) => {
  try {
    const input: PricingCalculationInput = req.body;
    const breakdown = PricingEngine.calculate(input);
    return res.json({ success: true, data: breakdown, ...breakdown });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 4. CREATE new custom service
const createServiceHandler = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const {
      name,
      category,
      description,
      specifications,
      durationHours,
      basePrice,
      labourCost,
      gstRate,
      materialsNeeded,
      applicableType,
      warrantyMonths,
      imageUrl,
      benefits,
      processSteps,
      includedActivities,
      excludedActivities,
      brands,
      skillCategory,
      customerFacing,
      popular,
      recommended,
    } = req.body;

    if (!name || !category || basePrice === undefined) {
      return res.status(400).json({ error: 'Name, category and base price are required' });
    }

    const serviceCode = `AS-SVC-${Math.floor(100 + Math.random() * 900)}`;

    const service = await prisma.service.create({
      data: {
        tenantId,
        serviceCode,
        name: name.trim(),
        category,
        description: description || '',
        specifications: specifications || null,
        durationHours: durationHours ? parseFloat(durationHours) : 4.0,
        basePrice: new Prisma.Decimal(basePrice),
        labourCost: labourCost ? new Prisma.Decimal(labourCost) : new Prisma.Decimal(0),
        gstRate: gstRate ? new Prisma.Decimal(gstRate) : new Prisma.Decimal(18.0),
        materialsNeeded: materialsNeeded ? (typeof materialsNeeded === 'string' ? materialsNeeded : JSON.stringify(materialsNeeded)) : null,
        applicableType: applicableType || 'ALL',
        warrantyMonths: warrantyMonths ? parseInt(warrantyMonths) : 12,
        imageUrl: imageUrl || null,
        benefits: benefits ? (typeof benefits === 'string' ? benefits : JSON.stringify(benefits)) : null,
        processSteps: processSteps ? (typeof processSteps === 'string' ? processSteps : JSON.stringify(processSteps)) : null,
        includedActivities: includedActivities ? (typeof includedActivities === 'string' ? includedActivities : JSON.stringify(includedActivities)) : null,
        excludedActivities: excludedActivities ? (typeof excludedActivities === 'string' ? excludedActivities : JSON.stringify(excludedActivities)) : null,
        brands: brands ? (typeof brands === 'string' ? brands : JSON.stringify(brands)) : null,
        skillCategory: skillCategory || 'DETAILING',
        customerFacing: customerFacing || null,
        popular: Boolean(popular),
        recommended: Boolean(recommended),
        active: true,
      },
    });

    return res.status(201).json(formatService(service));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

router.post('/', createServiceHandler);
router.post('/services', createServiceHandler);

// 5. UPDATE service
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const body = req.body;

    const data: any = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.category !== undefined) data.category = body.category;
    if (body.description !== undefined) data.description = body.description;
    if (body.durationHours !== undefined) data.durationHours = parseFloat(body.durationHours);
    if (body.basePrice !== undefined) data.basePrice = new Prisma.Decimal(body.basePrice);
    if (body.labourCost !== undefined) data.labourCost = new Prisma.Decimal(body.labourCost);
    if (body.gstRate !== undefined) data.gstRate = new Prisma.Decimal(body.gstRate);
    if (body.applicableType !== undefined) data.applicableType = body.applicableType;
    if (body.warrantyMonths !== undefined) data.warrantyMonths = parseInt(body.warrantyMonths);
    if (body.imageUrl !== undefined) data.imageUrl = body.imageUrl;
    if (body.benefits !== undefined) data.benefits = typeof body.benefits === 'string' ? body.benefits : JSON.stringify(body.benefits);
    if (body.processSteps !== undefined) data.processSteps = typeof body.processSteps === 'string' ? body.processSteps : JSON.stringify(body.processSteps);
    if (body.includedActivities !== undefined) data.includedActivities = typeof body.includedActivities === 'string' ? body.includedActivities : JSON.stringify(body.includedActivities);
    if (body.excludedActivities !== undefined) data.excludedActivities = typeof body.excludedActivities === 'string' ? body.excludedActivities : JSON.stringify(body.excludedActivities);
    if (body.brands !== undefined) data.brands = typeof body.brands === 'string' ? body.brands : JSON.stringify(body.brands);
    if (body.popular !== undefined) data.popular = Boolean(body.popular);
    if (body.recommended !== undefined) data.recommended = Boolean(body.recommended);
    if (body.skillCategory !== undefined) data.skillCategory = body.skillCategory;
    if (body.active !== undefined) data.active = Boolean(body.active);

    const updated = await prisma.service.update({
      where: { id },
      data,
    });

    return res.json(formatService(updated));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 6. DUPLICATE service
router.post('/:id/duplicate', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const original = await prisma.service.findFirst({
      where: { id, tenantId },
    });
    if (!original) return res.status(404).json({ error: 'Service not found' });

    const newCode = `AS-SVC-${Math.floor(100 + Math.random() * 900)}`;
    const duplicate = await prisma.service.create({
      data: {
        tenantId,
        serviceCode: newCode,
        name: `${original.name} (Copy)`,
        category: original.category,
        description: original.description,
        specifications: original.specifications,
        durationHours: original.durationHours,
        basePrice: original.basePrice,
        labourCost: original.labourCost,
        gstRate: original.gstRate,
        materialsNeeded: original.materialsNeeded,
        applicableType: original.applicableType,
        warrantyMonths: original.warrantyMonths,
        imageUrl: original.imageUrl,
        benefits: original.benefits,
        processSteps: original.processSteps,
        includedActivities: original.includedActivities,
        excludedActivities: original.excludedActivities,
        brands: original.brands,
        skillCategory: original.skillCategory,
        popular: false,
        recommended: false,
        active: true,
      },
    });

    return res.status(201).json(formatService(duplicate));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 7. TOGGLE Active state
router.patch('/:id/toggle-active', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const service = await prisma.service.findFirst({ where: { id, tenantId } });
    if (!service) return res.status(404).json({ error: 'Service not found' });

    const updated = await prisma.service.update({
      where: { id },
      data: { active: !service.active },
    });

    return res.json(formatService(updated));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
