import { Router, Request, Response } from 'express';
import { WorkshopService } from '../services/workshopService';
import { QCService } from '../services/qcService';
import { InventoryService } from '../services/inventoryService';
import { getDefaultTenantId } from '../middleware/tenant';
import { prisma } from '../prisma';
import crypto from 'crypto';

const router = Router();

// GET all job cards
router.get('/jobcards', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, priority, search, category, vehicleCategory } = req.query;

    const jobCards = await WorkshopService.listJobCards(tenantId, {
      category: category ? String(category) : undefined,
      vehicleCategory: vehicleCategory ? String(vehicleCategory) : undefined,
      status: status ? String(status) : undefined,
      priority: priority ? String(priority) : undefined,
      search: search ? String(search) : undefined,
    });

    return res.json(jobCards);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET single job card by ID
router.get('/jobcards/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const jobCard = await WorkshopService.getJobCard(tenantId, id);
    return res.json(jobCard);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// CREATE intelligent multi-category job card (Garage, Detailing, Modification)
router.post('/jobcards', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const rawCategory = (req.body.category || 'DETAILING').toString().toUpperCase();
    const category = ['GARAGE', 'DETAILING', 'MODIFICATION'].includes(rawCategory)
      ? (rawCategory as 'GARAGE' | 'DETAILING' | 'MODIFICATION')
      : 'DETAILING';

    let customerId = req.body.customerId;
    let vehicleId = req.body.vehicleId;

    // Support inline customer creation/resolution
    if (!customerId && req.body.customer) {
      const c = req.body.customer;
      const existing = await prisma.customer.findFirst({
        where: { tenantId, phone: c.phone },
      });
      if (existing) {
        customerId = existing.id;
      } else {
        const createdCustomer = await prisma.customer.create({
          data: {
            tenantId,
            name: c.name || 'New Customer',
            phone: c.phone || '0000000000',
            email: c.email || undefined,
            address: c.address || undefined,
            city: c.city || 'Bangalore',
            customerType: c.customerType || 'INDIVIDUAL',
            lifetimeValue: 0,
          },
        });
        customerId = createdCustomer.id;
      }
    }

    // Support inline vehicle creation/resolution
    if (!vehicleId && req.body.vehicle) {
      const v = req.body.vehicle;
      const reg = (v.registrationNumber || 'TEMP-REG').trim().toUpperCase();
      const existing = await prisma.vehicle.findFirst({
        where: { tenantId, registrationNumber: reg },
      });
      if (existing) {
        vehicleId = existing.id;
      } else {
        const createdVehicle = await prisma.vehicle.create({
          data: {
            tenantId,
            customerId: customerId!,
            type: v.type === 'BIKE' ? 'BIKE' : 'CAR',
            brand: v.brand || 'Generic',
            model: v.model || 'Model',
            variant: v.variant || undefined,
            year: parseInt(v.year) || new Date().getFullYear(),
            color: v.color || undefined,
            registrationNumber: reg,
            fuelType: v.fuelType || 'Petrol',
            odometer: parseInt(v.odometer) || 0,
          },
        });
        vehicleId = createdVehicle.id;
      }
    }

    if (!customerId || !vehicleId) {
      return res.status(400).json({ error: 'Valid customer and vehicle are required to create a Job Card' });
    }

    const {
      serviceAdvisor = 'Lead Advisor',
      technicians = 'Ravi Sharma, Suresh K',
      servicesList = 'General Service & Inspection',
      estimatedDeliveryDate,
      priority = 'MEDIUM',
      customerNotes,
      internalNotes,
      vehicleCategory = 'CAR',
      metadata,
      complaints,
      workInstructions,
      parts,
      labour,
      aiAnalysis,
      qcChecklist,
      warrantyDetails,
      customerApprovalStatus = 'NOT_REQUIRED',
      customerSignature,
      technicianSignature,
      advisorSignature,
      serviceItems = [],
    } = req.body;

    // Calculate deterministic financials
    const fin = WorkshopService.calculateFinancials({
      parts: Array.isArray(parts) ? parts : [],
      labour: Array.isArray(labour) ? labour : [],
      serviceAmount: parseFloat(req.body.serviceAmount || req.body.estimatedCost || 0),
      discount: parseFloat(req.body.discountAmount || 0),
      gstRate: parseFloat(req.body.gstRate || 18.0),
      advancePaid: parseFloat(req.body.advancePaid || 0),
    });

    const jobCardNumber = await WorkshopService.generateJobCardNumber(tenantId, category);
    const trackingToken = crypto.randomBytes(16).toString('hex');

    // Category-specific initial task & project update titles
    const categoryTitles: Record<string, { task: string; desc: string; update: string }> = {
      GARAGE: {
        task: 'Intake Inspection, OBD Diagnostic Scan & Road Test',
        desc: 'Perform multi-point mechanical inspection, fluid check, and diagnose reported customer symptoms.',
        update: 'Vehicle Received at Garage Bay - Diagnostic Intake Commenced',
      },
      DETAILING: {
        task: 'Surface Inspection, Paint Depth Gauging & Decontamination',
        desc: 'Measure clear coat thickness, record pre-existing swirl marks/scratches, and prepare for paint correction.',
        update: 'Vehicle Received at Detailing Studio - Inspection & Decon Commenced',
      },
      MODIFICATION: {
        task: 'Pre-Modification Fitment, Electrical & Fabrication Audit',
        desc: 'Verify customisation design brief, check stock fitment clearances, and inspect baseline wiring.',
        update: 'Vehicle Received at Custom Studio - Pre-Mod Fabrication Audit Commenced',
      },
    };
    const titleConfig = categoryTitles[category] || categoryTitles.DETAILING;

    const jobCard = await prisma.jobCard.create({
      data: {
        tenantId,
        category,
        vehicleCategory: vehicleCategory === 'BIKE' ? 'BIKE' : 'CAR',
        jobCardNumber,
        trackingToken,
        customerId,
        vehicleId,
        serviceAdvisor,
        technicians,
        servicesList: typeof servicesList === 'string' ? servicesList : JSON.stringify(servicesList),
        estimatedCost: fin.grandTotal,
        advancePaid: fin.advancePaid,
        subtotal: fin.subtotal,
        taxAmount: fin.gstAmount,
        grandTotal: fin.grandTotal,
        discountAmount: fin.discount,
        gstRate: fin.gstRate,
        startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
        estimatedDeliveryDate: estimatedDeliveryDate
          ? new Date(estimatedDeliveryDate)
          : new Date(Date.now() + 3 * 24 * 3600 * 1000),
        priority,
        customerNotes,
        internalNotes,
        metadataJson: metadata ? (typeof metadata === 'string' ? metadata : JSON.stringify(metadata)) : null,
        complaintsJson: complaints ? (typeof complaints === 'string' ? complaints : JSON.stringify(complaints)) : null,
        workInstructionsJson: workInstructions ? (typeof workInstructions === 'string' ? workInstructions : JSON.stringify(workInstructions)) : null,
        partsJson: parts ? (typeof parts === 'string' ? parts : JSON.stringify(parts)) : null,
        labourJson: labour ? (typeof labour === 'string' ? labour : JSON.stringify(labour)) : null,
        aiAnalysisJson: aiAnalysis ? (typeof aiAnalysis === 'string' ? aiAnalysis : JSON.stringify(aiAnalysis)) : null,
        qcChecklistJson: qcChecklist ? (typeof qcChecklist === 'string' ? qcChecklist : JSON.stringify(qcChecklist)) : null,
        warrantyDetailsJson: warrantyDetails ? (typeof warrantyDetails === 'string' ? warrantyDetails : JSON.stringify(warrantyDetails)) : null,
        customerApprovalStatus,
        customerSignature,
        technicianSignature,
        advisorSignature,
        tasks: {
          create: [
            {
              title: titleConfig.task,
              description: titleConfig.desc,
              assignedTo: technicians ? technicians.split(',')[0].trim() : 'Ravi Sharma',
              status: 'IN_PROGRESS',
              priority: 'HIGH',
            },
          ],
        },
        projectUpdates: {
          create: {
            stage: 'Vehicle Received',
            title: titleConfig.update,
            description: `Vehicle checked in to Workshop Bay #1 for ${category.toLowerCase()} workflow.`,
            mediaFiles: JSON.stringify([
              {
                url: 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=800&q=80',
                type: 'photo',
                caption: 'Initial Receiving View',
              },
            ]),
            uploadedBy: serviceAdvisor,
            isCustomerVisible: true,
          },
        },
        ...(Array.isArray(serviceItems) && serviceItems.length > 0
          ? {
              serviceItems: {
                create: serviceItems.map((si: any) => ({
                  serviceName: si.serviceName || si.name || 'Service Item',
                  category: si.category || category,
                  productBrand: si.productBrand || si.brand || null,
                  package: si.package || null,
                  labourCharge: parseFloat(si.labourCharge || 0),
                  materialCharge: parseFloat(si.materialCharge || 0),
                  warranty: si.warranty || null,
                  status: 'PENDING',
                })),
              },
            }
          : {}),
      },
      include: {
        customer: true,
        vehicle: true,
        tasks: true,
        serviceItems: true,
      },
    });

    return res.status(201).json(jobCard);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// UPDATE / SAVE DRAFT of Job Card with immutable category guard
router.put('/jobcards/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const existing = await prisma.jobCard.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return res.status(404).json({ error: 'Job Card not found' });

    // Enforce category immutability
    if (req.body.category && req.body.category !== existing.category) {
      return res.status(400).json({
        error: `Job card category is immutable after creation. Existing category is "${existing.category}".`,
      });
    }

    const {
      serviceAdvisor,
      technicians,
      servicesList,
      priority,
      customerNotes,
      internalNotes,
      vehicleCategory,
      metadata,
      complaints,
      workInstructions,
      parts,
      labour,
      aiAnalysis,
      qcChecklist,
      warrantyDetails,
      customerApprovalStatus,
      customerSignature,
      technicianSignature,
      advisorSignature,
      estimatedDeliveryDate,
    } = req.body;

    // Recalculate financials if parts/labour/discount provided
    const partsList = parts !== undefined ? (Array.isArray(parts) ? parts : JSON.parse(parts || '[]')) : (existing.partsJson ? JSON.parse(existing.partsJson) : []);
    const labourList = labour !== undefined ? (Array.isArray(labour) ? labour : JSON.parse(labour || '[]')) : (existing.labourJson ? JSON.parse(existing.labourJson) : []);
    const advancePaid = req.body.advancePaid !== undefined ? parseFloat(req.body.advancePaid) : Number(existing.advancePaid);
    const discountAmount = req.body.discountAmount !== undefined ? parseFloat(req.body.discountAmount) : Number(existing.discountAmount);
    const gstRate = req.body.gstRate !== undefined ? parseFloat(req.body.gstRate) : Number(existing.gstRate);

    const fin = WorkshopService.calculateFinancials({
      parts: partsList,
      labour: labourList,
      serviceAmount: parseFloat(req.body.serviceAmount || req.body.estimatedCost || existing.estimatedCost),
      discount: discountAmount,
      gstRate,
      advancePaid,
    });

    const updated = await prisma.jobCard.update({
      where: { id },
      data: {
        serviceAdvisor: serviceAdvisor || existing.serviceAdvisor,
        technicians: technicians || existing.technicians,
        servicesList: servicesList ? (typeof servicesList === 'string' ? servicesList : JSON.stringify(servicesList)) : existing.servicesList,
        priority: priority || existing.priority,
        customerNotes: customerNotes !== undefined ? customerNotes : existing.customerNotes,
        internalNotes: internalNotes !== undefined ? internalNotes : existing.internalNotes,
        vehicleCategory: vehicleCategory || existing.vehicleCategory,
        estimatedCost: fin.grandTotal,
        advancePaid: fin.advancePaid,
        subtotal: fin.subtotal,
        taxAmount: fin.gstAmount,
        grandTotal: fin.grandTotal,
        discountAmount: fin.discount,
        gstRate: fin.gstRate,
        estimatedDeliveryDate: estimatedDeliveryDate ? new Date(estimatedDeliveryDate) : existing.estimatedDeliveryDate,
        metadataJson: metadata !== undefined ? (typeof metadata === 'string' ? metadata : JSON.stringify(metadata)) : existing.metadataJson,
        complaintsJson: complaints !== undefined ? (typeof complaints === 'string' ? complaints : JSON.stringify(complaints)) : existing.complaintsJson,
        workInstructionsJson: workInstructions !== undefined ? (typeof workInstructions === 'string' ? workInstructions : JSON.stringify(workInstructions)) : existing.workInstructionsJson,
        partsJson: parts !== undefined ? (typeof parts === 'string' ? parts : JSON.stringify(parts)) : existing.partsJson,
        labourJson: labour !== undefined ? (typeof labour === 'string' ? labour : JSON.stringify(labour)) : existing.labourJson,
        aiAnalysisJson: aiAnalysis !== undefined ? (typeof aiAnalysis === 'string' ? aiAnalysis : JSON.stringify(aiAnalysis)) : existing.aiAnalysisJson,
        qcChecklistJson: qcChecklist !== undefined ? (typeof qcChecklist === 'string' ? qcChecklist : JSON.stringify(qcChecklist)) : existing.qcChecklistJson,
        warrantyDetailsJson: warrantyDetails !== undefined ? (typeof warrantyDetails === 'string' ? warrantyDetails : JSON.stringify(warrantyDetails)) : existing.warrantyDetailsJson,
        customerApprovalStatus: customerApprovalStatus || existing.customerApprovalStatus,
        customerSignature: customerSignature !== undefined ? customerSignature : existing.customerSignature,
        technicianSignature: technicianSignature !== undefined ? technicianSignature : existing.technicianSignature,
        advisorSignature: advisorSignature !== undefined ? advisorSignature : existing.advisorSignature,
      },
      include: {
        customer: true,
        vehicle: true,
        serviceItems: true,
        tasks: true,
      },
    });

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// CUSTOMER APPROVAL endpoint
router.post('/jobcards/:id/approve', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { approved, signature, notes } = req.body;

    const jobCard = await prisma.jobCard.findFirst({ where: { id, tenantId } });
    if (!jobCard) return res.status(404).json({ error: 'Job Card not found' });

    const status = approved ? 'APPROVED' : 'REJECTED';
    const updated = await prisma.jobCard.update({
      where: { id },
      data: {
        customerApprovalStatus: status,
        customerSignature: signature || jobCard.customerSignature,
      },
    });

    await WorkshopService.addProjectUpdate(tenantId, id, {
      stage: jobCard.status,
      title: `Scope ${status}: Customer Approval Recorded`,
      description: notes || `Customer formally ${status.toLowerCase()} estimate and work scope.`,
      uploadedBy: 'Customer Portal',
      isCustomerVisible: true,
    });

    return res.json({ success: true, status, updated });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// UPDATE stage/status of job card with state transition validation
router.patch('/jobcards/:id/stage', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { status, notes, notifyCustomer } = req.body;

    const updated = await WorkshopService.updateStage(tenantId, id, status, notes, notifyCustomer);
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// ADD project update (media upload)
router.post('/jobcards/:id/updates', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const update = await WorkshopService.addProjectUpdate(tenantId, id, req.body);
    return res.status(201).json(update);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// ADD task to job card
router.post('/jobcards/:id/tasks', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, assignedTo, priority = 'MEDIUM', dueDate } = req.body;

    const task = await prisma.task.create({
      data: {
        jobCardId: id,
        title,
        description: description || null,
        assignedTo: assignedTo || 'Technician',
        priority,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
    });

    return res.status(201).json(task);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// UPDATE task status
router.patch('/tasks/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const task = await prisma.task.update({
      where: { id },
      data: {
        status,
        completedAt: status === 'COMPLETED' ? new Date() : null,
      },
    });
    return res.json(task);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// SUBMIT Quality Inspection (QC)
router.post('/jobcards/:id/qc', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const qc = await QCService.submitInspection(tenantId, id, req.body);
    return res.json(qc);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// CONSUME material for job card (deduct inventory transactionally)
router.post('/jobcards/:id/consume-material', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { productId, quantity, notes, technicianName, batchId } = req.body;
    const userId = (req as any).user?.id;

    const result = await InventoryService.consumeMaterial(tenantId, {
      jobCardId: id,
      productId,
      quantity,
      notes,
      technicianName,
      batchId,
      userId,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// GET materials consumed on a specific job card
router.get('/jobcards/:id/consumed-materials', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const materials = await prisma.inventoryMovement.findMany({
      where: { tenantId, jobCardId: id, type: 'STOCK_OUT_JOB' },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            name: true,
            brand: true,
            unit: true,
            purchasePrice: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, materials });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ====================================================
// CROSS-PLATFORM MOBILE & DESKTOP ALIAS ENDPOINTS
// ====================================================

// GET /jobs (mobile alias for /jobcards)
router.get('/jobs', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { stage, status, priority, search } = req.query;

    const jobCards = await WorkshopService.listJobCards(tenantId, {
      status: (stage || status) ? String(stage || status) : undefined,
      priority: priority ? String(priority) : undefined,
      search: search ? String(search) : undefined,
    });

    return res.json(jobCards);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /jobs/:id (mobile alias for /jobcards/:id)
router.get('/jobs/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;

    const jobCard = await WorkshopService.getJobCard(tenantId, id);
    return res.json(jobCard);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// PATCH /jobs/:id/stage (mobile alias for stage update)
router.patch('/jobs/:id/stage', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { newStage, status, notes, notifyCustomer } = req.body;

    const targetStage = newStage || status;
    const updated = await WorkshopService.updateStage(tenantId, id, targetStage, notes, notifyCustomer);
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// PATCH /jobs/:id/tasks/:taskId/complete (mobile task completion endpoint)
router.patch('/jobs/:id/tasks/:taskId/complete', async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const task = await prisma.task.update({
      where: { id: taskId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
    return res.json({ success: true, task });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /jobs/:id/intake (vehicle 360 intake inspection recording)
router.post('/jobs/:id/intake', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { id } = req.params;
    const { damages, odometer, fuelLevel, customerSignature } = req.body;

    // Attach project update with intake findings
    const update = await WorkshopService.addProjectUpdate(tenantId, id, {
      stage: 'Vehicle Received',
      title: 'Vehicle Intake Inspection Completed',
      description: `Intake logged. Odometer: ${odometer || 'N/A'} KM, Fuel: ${fuelLevel || 'N/A'}. Logged ${Array.isArray(damages) ? damages.length : 0} pre-existing surface conditions.`,
      mediaFiles: Array.isArray(damages)
        ? damages
            .filter((d: any) => d.photoUrl)
            .map((d: any) => ({
              url: d.photoUrl,
              type: 'photo',
              caption: d.location || 'Pre-existing damage',
            }))
        : [],
      uploadedBy: 'Mobile Field App',
      isCustomerVisible: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Vehicle intake inspection logged successfully',
      update,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
