import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';

const router = Router();

router.get('/campaigns', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const campaigns = await prisma.campaign.findMany({
      where: { tenantId },
      orderBy: { startDate: 'desc' }
    });

    const totalBudget = campaigns.reduce((acc, c) => acc + Number(c.budget), 0);
    const totalSpent = campaigns.reduce((acc, c) => acc + Number(c.spent), 0);
    const totalLeads = campaigns.reduce((acc, c) => acc + c.leadsGenerated, 0);
    const totalRevenue = campaigns.reduce((acc, c) => acc + Number(c.revenueGenerated), 0);
    const overallRoas = totalSpent > 0 ? (totalRevenue / totalSpent).toFixed(2) : '0';

    return res.json({
      campaigns,
      summary: {
        totalBudget,
        totalSpent,
        totalLeads,
        totalRevenue,
        overallRoas
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/campaigns', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { name, objective, source, budget, spent = 0, startDate, endDate } = req.body;
    if (!name || !objective || !source || !budget) {
      return res.status(400).json({ error: 'Name, objective, source, and budget are required' });
    }

    const campaign = await prisma.campaign.create({
      data: {
        tenantId,
        name,
        objective,
        source,
        budget: parseFloat(budget),
        spent: parseFloat(spent) || 0,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : new Date(Date.now() + 30*24*3600*1000),
        status: 'ACTIVE'
      }
    });

    return res.status(201).json(campaign);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// SIMULATE Meta Lead Ads Webhook ingestion
router.post('/campaigns/sync-meta-lead', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { campaignId, customerName, phone, email, vehicleModel, requiredService } = req.body;

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    const lead = await prisma.lead.create({
      data: {
        tenantId,
        customerName: customerName || 'Meta Ad Lead',
        phone: phone || '+91 98450 ' + Math.floor(10000 + Math.random() * 90000),
        email: email || 'lead@example.com',
        vehicleType: 'CAR',
        vehicleModel: vehicleModel || 'Mahindra Thar Roxx',
        requiredService: requiredService || 'Graphene Ceramic Coating',
        source: 'META_ADS',
        campaignName: campaign?.name || 'Meta Monsoon Detailing Campaign',
        priority: 'HIGH',
        status: 'NEW',
        notes: 'Inbound lead received via Meta Lead Instant Form integration.'
      }
    });

    if (campaign) {
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { leadsGenerated: { increment: 1 } }
      });
    }

    // Automated trigger log
    await prisma.communicationLog.create({
      data: {
        tenantId,
        recipient: lead.phone,
        channel: 'WHATSAPP',
        template: 'meta_lead_instant_reply',
        content: `Hi ${lead.customerName}! Thank you for your interest in AutoStudio 360's ${requiredService}. Our studio coordinator will share our package catalog with you immediately!`,
        status: 'SIMULATED',
        relatedId: lead.id
      }
    });

    return res.status(201).json({ success: true, lead });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
