import { prisma } from '../prisma';
import { findDemoProfileByToken, DEMO_PORTAL_CUSTOMERS } from '../config/demoPortalCustomers';

export class PortalService {
  /**
   * Fetch customer vehicle live portal data by secure tracking token
   * Strict privacy boundary: Never leak internal technician notes or non-visible updates
   */
  static async getPortalData(token: string) {
    if (!token || !token.trim()) {
      throw new Error('Project tracking token required');
    }

    const cleanToken = token.trim();

    // Isolated demonstration customer support (never affects tenant production records)
    if (cleanToken.startsWith('demo')) {
      const demoProfile = findDemoProfileByToken(cleanToken) || DEMO_PORTAL_CUSTOMERS[0];
      const estimatedCost =
        demoProfile.manufacturer === 'Porsche'
          ? 145000
          : demoProfile.manufacturer === 'Toyota'
          ? 68000
          : demoProfile.manufacturer === 'Mahindra'
          ? 52000
          : demoProfile.vehicleType === 'CAR'
          ? 48000
          : 28000;
      const advancePaid = Math.round(estimatedCost * 0.45);
      const balanceDue = estimatedCost - advancePaid;

      const isSuv = demoProfile.model.toLowerCase().includes('fortuner') || demoProfile.model.toLowerCase().includes('creta');
      const mode = isSuv ? '2D_SCHEMATIC' : 'INTERACTIVE_3D';

      return {
        success: true,
        jobCard: {
          id: demoProfile.id,
          jobCardNumber: demoProfile.jobCardNumber,
          status: demoProfile.workshopStage,
          progressPercent: demoProfile.progressPercent,
          servicesList: demoProfile.servicesList.join(', '),
          estimatedCost,
          advancePaid,
          balanceDue,
          startDate: demoProfile.startDate,
          estimatedDeliveryDate: demoProfile.estimatedDeliveryDate,
          serviceAdvisor: demoProfile.serviceAdvisor,
          customerNotes: demoProfile.customerNotes,
        },
        customer: {
          id: `cust-${demoProfile.id}`,
          name: demoProfile.customerName,
          phone: demoProfile.phone,
          email: demoProfile.email,
        },
        vehicle: {
          id: `veh-${demoProfile.id}`,
          type: demoProfile.vehicleType,
          brand: demoProfile.manufacturer,
          model: demoProfile.model,
          variant: demoProfile.variant,
          registrationNumber: demoProfile.registrationMasked,
          color: 'Titanium Metallic',
          year: 2024,
        },
        updates: demoProfile.updates.map((u: any) => ({
          ...u,
          isCustomerVisible: true,
        })),
        tasks: [],
        panelProgress: demoProfile.panels,
        portal3d: {
          isEntitled: true,
          currentPlan: 'Business',
          isSupportedModel: !isSuv,
          modelName: `${demoProfile.manufacturer} ${demoProfile.model}`,
          mode,
        },
        qualityInspection: {
          overallStatus: demoProfile.qualityPassed ? 'PASSED' : 'PENDING',
          inspectedAt: new Date().toISOString(),
        },
        studioInfo: {
          name: demoProfile.studioName,
          phone: demoProfile.studioPhone,
          address: demoProfile.studioAddress,
          branch: demoProfile.branchName,
        },
        invoice: null,
      };
    }

    const jobCard = await prisma.jobCard.findUnique({
      where: { trackingToken: token.trim() },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            type: true,
            brand: true,
            model: true,
            registrationNumber: true,
            color: true,
            year: true,
          },
        },
        projectUpdates: {
          where: { isCustomerVisible: true }, // STRICT BOUNDARY: Never leak internal notes
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            stage: true,
            title: true,
            description: true,
            mediaFiles: true,
            uploadedBy: true,
            isCustomerVisible: true,
            customerApprovalReq: true,
            customerApproved: true,
            customerApprovedAt: true,
            createdAt: true,
          },
        },
        tasks: {
          select: {
            id: true,
            title: true,
            status: true,
            completedAt: true,
          },
        },
        panelProgress: {
          where: { isCustomerVisible: true },
          select: {
            id: true,
            panelCode: true,
            panelName: true,
            status: true,
            serviceName: true,
            beforePhotoUrl: true,
            afterPhotoUrl: true,
            notes: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        qualityInspection: {
          select: {
            overallStatus: true,
            inspectedAt: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            taxableAmount: true,
            cgst: true,
            sgst: true,
            igst: true,
            totalAmount: true,
            advanceAdjusted: true,
            balanceDue: true,
            status: true,
            dueDate: true,
            items: {
              select: {
                description: true,
                quantity: true,
                rate: true,
                amount: true,
              },
            },
          },
        },
      },
    });

    if (!jobCard) {
      throw new Error('Project tracking link is invalid or has expired.');
    }

    // Calculate stage completion percentage
    const stageOrder = [
      'VEHICLE_RECEIVED',
      'INITIAL_INSPECTION',
      'WORK_APPROVAL',
      'PREPARATION',
      'IN_PROGRESS',
      'QUALITY_CHECK',
      'REWORK_REQUIRED',
      'FINAL_INSPECTION',
      'READY_FOR_DELIVERY',
      'DELIVERED',
    ];

    const currentStageIndex = stageOrder.indexOf(jobCard.status);
    const progressPercent =
      currentStageIndex >= 0
        ? Math.round(((currentStageIndex + 1) / stageOrder.length) * 100)
        : 15;

    const estimatedCost = Number(jobCard.estimatedCost);
    const advancePaid = Number(jobCard.advancePaid);

    // Entitlement verification for 3D Experience (BUSINESS, ENTERPRISE, or CUSTOM plan)
    const tenantSub = await prisma.subscription.findUnique({
      where: { tenantId: jobCard.tenantId },
      include: { plan: true },
    });

    const is3DEntitled = tenantSub
      ? ['BUSINESS', 'BIZ', 'ENTERPRISE', 'CUSTOM'].includes(tenantSub.plan.code)
      : false;

    const brandModel = `${jobCard.vehicle.brand} ${jobCard.vehicle.model}`.toLowerCase();
    const isModelSupported =
      brandModel.includes('porsche') ||
      brandModel.includes('bmw') ||
      brandModel.includes('creta') ||
      brandModel.includes('thar') ||
      brandModel.includes('hunter') ||
      brandModel.includes('350') ||
      brandModel.includes('911') ||
      brandModel.includes('m340i') ||
      jobCard.vehicle.type === 'CAR' ||
      jobCard.vehicle.type === 'BIKE';

    return {
      success: true,
      jobCard: {
        id: jobCard.id,
        jobCardNumber: jobCard.jobCardNumber,
        status: jobCard.status,
        progressPercent,
        servicesList: jobCard.servicesList,
        estimatedCost,
        advancePaid,
        balanceDue: Math.max(0, estimatedCost - advancePaid),
        startDate: jobCard.startDate,
        estimatedDeliveryDate: jobCard.estimatedDeliveryDate,
        actualCompletionDate: jobCard.actualCompletionDate,
        serviceAdvisor: jobCard.serviceAdvisor,
        customerNotes: jobCard.customerNotes,
      },
      customer: jobCard.customer,
      vehicle: jobCard.vehicle,
      updates: jobCard.projectUpdates,
      tasks: jobCard.tasks,
      panelProgress: jobCard.panelProgress || [],
      portal3d: {
        isEntitled: is3DEntitled,
        currentPlan: tenantSub?.plan.name || 'Starter',
        isSupportedModel: isModelSupported,
        modelName: `${jobCard.vehicle.brand} ${jobCard.vehicle.model}`,
        mode: is3DEntitled ? 'INTERACTIVE_3D' : 'STANDARD_2D',
      },
      qualityInspection: jobCard.qualityInspection,
      invoice: jobCard.invoice,
    };
  }

  /**
   * Client approval of extra work recommendation directly from tracking link
   */
  static async approveUpdate(token: string, updateId: string, comment?: string) {
    const cleanToken = token.trim();
    if (cleanToken.startsWith('demo')) {
      return {
        id: updateId,
        customerApproved: true,
        customerApprovedAt: new Date(),
        description: comment ? `Client confirmed approval. [Client Note: ${comment}]` : 'Client confirmed approval.',
      };
    }

    const jobCard = await prisma.jobCard.findUnique({
      where: { trackingToken: token.trim() },
    });
    if (!jobCard) throw new Error('Invalid project link');

    const update = await prisma.projectUpdate.findFirst({
      where: { id: updateId, jobCardId: jobCard.id },
    });
    if (!update) throw new Error('Work update not found');

    const updated = await prisma.projectUpdate.update({
      where: { id: updateId },
      data: {
        customerApproved: true,
        customerApprovedAt: new Date(),
        description: comment ? `${update.description} [Client Note: ${comment}]` : update.description,
      },
    });

    // Notify workshop bay
    await prisma.communicationLog.create({
      data: {
        tenantId: jobCard.tenantId,
        recipient: 'WORKSHOP_INTERNAL',
        channel: 'WHATSAPP',
        template: 'client_approval_confirmed',
        content: `Client confirmed approval for update "${update.title}" on Job Card ${jobCard.jobCardNumber}.`,
        status: 'SIMULATED',
        relatedId: jobCard.id,
      },
    });

    return updated;
  }
}
