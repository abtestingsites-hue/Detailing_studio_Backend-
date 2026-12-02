import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';

const router = Router();

// TICKETS
router.get('/tickets', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, priority } = req.query;
    const where: any = { tenantId };
    if (status) where.status = String(status);
    if (priority) where.priority = String(priority);

    const tickets = await prisma.supportTicket.findMany({
      where,
      include: {
        customer: true,
        vehicle: true
      },
      orderBy: { createdAt: 'desc' }
    });
    return res.json(tickets);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/tickets', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { customerId, vehicleId, category, priority, subject, description, assignedTo } = req.body;
    if (!customerId || !subject || !description) {
      return res.status(400).json({ error: 'Customer, subject, and description required' });
    }

    const count = await prisma.supportTicket.count({ where: { tenantId } });
    const ticketNumber = `TCK-26-${(count + 101).toString()}`;

    const ticket = await prisma.supportTicket.create({
      data: {
        tenantId,
        ticketNumber,
        customerId,
        vehicleId: vehicleId || null,
        category: category || 'General Enquiry',
        priority: priority || 'MEDIUM',
        subject,
        description,
        assignedTo: assignedTo || 'Support Desk',
        status: 'OPEN'
      },
      include: { customer: true, vehicle: true }
    });

    return res.status(201).json(ticket);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/tickets/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, resolutionNotes, assignedTo } = req.body;
    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        status,
        resolutionNotes,
        assignedTo
      }
    });
    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// WARRANTIES
router.get('/warranties', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const warranties = await prisma.warranty.findMany({
      where: { tenantId },
      include: {
        customer: true,
        vehicle: true
      },
      orderBy: { endDate: 'asc' }
    });
    return res.json(warranties);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/warranties', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { customerId, vehicleId, serviceName, productSerial, durationYears = 3, terms } = req.body;
    if (!customerId || !vehicleId || !serviceName) {
      return res.status(400).json({ error: 'Customer, vehicle and service name required' });
    }

    const count = await prisma.warranty.count({ where: { tenantId } });
    const warrantyNumber = `WR-26-${(count + 1001).toString()}`;

    const start = new Date();
    const end = new Date();
    end.setFullYear(end.getFullYear() + parseInt(durationYears));

    const warranty = await prisma.warranty.create({
      data: {
        tenantId,
        warrantyNumber,
        customerId,
        vehicleId,
        serviceName,
        productSerial: productSerial || null,
        startDate: start,
        endDate: end,
        terms: terms || 'Standard AutoStudio Warranty Protection Policy',
        status: 'ACTIVE'
      },
      include: { customer: true, vehicle: true }
    });

    return res.status(201).json(warranty);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
