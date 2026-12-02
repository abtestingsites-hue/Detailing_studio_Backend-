import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import crypto from 'crypto';

export const WORKSHOP_STAGES = [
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
] as const;

export type WorkshopStage = typeof WORKSHOP_STAGES[number];

export type JobCardCategory = 'GARAGE' | 'DETAILING' | 'MODIFICATION';

export interface FinancialCalculationResult {
  partsTotal: number;
  labourTotal: number;
  serviceAmount: number;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  grandTotal: number;
  advancePaid: number;
  balanceDue: number;
}

// Legal transition graph
export const ALLOWED_TRANSITIONS: Record<WorkshopStage, WorkshopStage[]> = {
  VEHICLE_RECEIVED: ['INITIAL_INSPECTION', 'WORK_APPROVAL'],
  INITIAL_INSPECTION: ['WORK_APPROVAL', 'PREPARATION'],
  WORK_APPROVAL: ['PREPARATION', 'IN_PROGRESS'],
  PREPARATION: ['IN_PROGRESS'],
  IN_PROGRESS: ['QUALITY_CHECK', 'PREPARATION'],
  QUALITY_CHECK: ['REWORK_REQUIRED', 'FINAL_INSPECTION', 'READY_FOR_DELIVERY'],
  REWORK_REQUIRED: ['IN_PROGRESS', 'FINAL_INSPECTION'],
  FINAL_INSPECTION: ['READY_FOR_DELIVERY', 'REWORK_REQUIRED'],
  READY_FOR_DELIVERY: ['DELIVERED', 'FINAL_INSPECTION'],
  DELIVERED: [], // Terminal stage
};

export class WorkshopService {
  /**
   * Validate if a stage transition is legally allowed
   */
  static isValidTransition(currentStage: string, nextStage: string): boolean {
    if (currentStage === nextStage) return true;
    const allowed = ALLOWED_TRANSITIONS[currentStage as WorkshopStage];
    if (!allowed) return false;
    return allowed.includes(nextStage as WorkshopStage);
  }

  /**
   * Automatically generate category-specific unique job card number
   * Format: PREFIX-YYYY-000001 (e.g. GAR-2026-000001, DET-2026-000001, MOD-2026-000001)
   */
  static async generateJobCardNumber(tenantId: string, category: JobCardCategory = 'DETAILING'): Promise<string> {
    const prefixMap: Record<JobCardCategory, string> = {
      GARAGE: 'GAR',
      DETAILING: 'DET',
      MODIFICATION: 'MOD',
    };
    const prefix = prefixMap[category] || 'DET';
    const year = new Date().getFullYear();

    // Count existing for tenant + category + year pattern
    const pattern = `${prefix}-${year}-%`;
    const count = await prisma.jobCard.count({
      where: {
        tenantId,
        jobCardNumber: {
          startsWith: `${prefix}-${year}-`,
        },
      },
    });

    let seq = count + 1;
    let jobCardNumber = `${prefix}-${year}-${seq.toString().padStart(6, '0')}`;

    // Collision check guard
    let exists = await prisma.jobCard.findFirst({
      where: { tenantId, jobCardNumber },
      select: { id: true },
    });
    while (exists) {
      seq += 1;
      jobCardNumber = `${prefix}-${year}-${seq.toString().padStart(6, '0')}`;
      exists = await prisma.jobCard.findFirst({
        where: { tenantId, jobCardNumber },
        select: { id: true },
      });
    }

    return jobCardNumber;
  }

  /**
   * Deterministic financial calculation engine for Job Cards
   */
  static calculateFinancials(params: {
    parts?: Array<{ quantity?: number; unitPrice?: number }>;
    labour?: Array<{ hours?: number; rate?: number; amount?: number }>;
    serviceAmount?: number;
    discount?: number;
    gstRate?: number;
    advancePaid?: number;
  }): FinancialCalculationResult {
    const partsTotal = (params.parts || []).reduce((acc, p) => {
      const q = Number(p.quantity) || 0;
      const u = Number(p.unitPrice) || 0;
      return acc + q * u;
    }, 0);

    const labourTotal = (params.labour || []).reduce((acc, l) => {
      if (typeof l.amount === 'number' && !isNaN(l.amount)) return acc + l.amount;
      const h = Number(l.hours) || 0;
      const r = Number(l.rate) || 0;
      return acc + h * r;
    }, 0);

    const serviceAmount = Number(params.serviceAmount) || 0;
    const subtotal = partsTotal + labourTotal + serviceAmount;
    const discount = Math.min(subtotal, Math.max(0, Number(params.discount) || 0));
    const taxableAmount = Math.max(0, subtotal - discount);
    const gstRate = typeof params.gstRate === 'number' && !isNaN(params.gstRate) ? params.gstRate : 18.0;
    const gstAmount = parseFloat(((taxableAmount * gstRate) / 100).toFixed(2));
    const grandTotal = parseFloat((taxableAmount + gstAmount).toFixed(2));
    const advancePaid = Math.max(0, Number(params.advancePaid) || 0);
    const balanceDue = parseFloat(Math.max(0, grandTotal - advancePaid).toFixed(2));

    return {
      partsTotal,
      labourTotal,
      serviceAmount,
      subtotal,
      discount,
      taxableAmount,
      gstRate,
      gstAmount,
      grandTotal,
      advancePaid,
      balanceDue,
    };
  }

  /**
   * List all job cards for tenant with category, status, and multi-field search
   */
  static async listJobCards(
    tenantId: string,
    options: {
      category?: string;
      status?: string;
      priority?: string;
      search?: string;
      vehicleCategory?: string;
    } = {}
  ) {
    const where: Prisma.JobCardWhereInput = { tenantId };

    if (options.category && options.category !== 'ALL') {
      where.category = options.category;
    }
    if (options.status) where.status = options.status;
    if (options.priority) where.priority = options.priority;
    if (options.vehicleCategory) where.vehicleCategory = options.vehicleCategory;

    if (options.search) {
      where.OR = [
        { jobCardNumber: { contains: options.search, mode: 'insensitive' } },
        { customer: { name: { contains: options.search, mode: 'insensitive' } } },
        { customer: { phone: { contains: options.search, mode: 'insensitive' } } },
        { vehicle: { registrationNumber: { contains: options.search, mode: 'insensitive' } } },
        { vehicle: { model: { contains: options.search, mode: 'insensitive' } } },
        { vehicle: { brand: { contains: options.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.jobCard.findMany({
      where,
      include: {
        customer: true,
        vehicle: true,
        serviceItems: true,
        tasks: true,
        projectUpdates: {
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
        qualityInspection: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get single job card with complete relations
   */
  static async getJobCard(tenantId: string, id: string) {
    const jobCard = await prisma.jobCard.findFirst({
      where: { id, tenantId },
      include: {
        customer: true,
        vehicle: true,
        serviceItems: true,
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
        projectUpdates: {
          orderBy: { createdAt: 'desc' },
        },
        qualityInspection: true,
        inventoryMovements: {
          include: { product: true },
        },
        invoice: {
          include: { payments: true },
        },
      },
    });

    if (!jobCard) throw new Error('Job Card not found');
    return jobCard;
  }

  /**
   * Transition job card workflow stage with state machine validation
   */
  static async updateStage(tenantId: string, jobCardId: string, newStage: string, notes?: string, notifyCustomer: boolean = true) {
    const currentJob = await prisma.jobCard.findFirst({
      where: { id: jobCardId, tenantId },
      include: { customer: true, vehicle: true },
    });
    if (!currentJob) throw new Error('Job Card not found');

    // State transition guard
    if (!this.isValidTransition(currentJob.status, newStage)) {
      // Allow administrator override if necessary, but strictly forbid bypassing to delivered
      if (newStage === 'DELIVERED' && currentJob.status !== 'READY_FOR_DELIVERY') {
        throw new Error(
          `Invalid stage transition: Cannot jump directly from ${currentJob.status} to DELIVERED without quality inspection and readiness handover.`
        );
      }
    }

    const updateData: Prisma.JobCardUpdateInput = { status: newStage };
    if (newStage === 'DELIVERED') {
      updateData.actualCompletionDate = new Date();
    }

    const updated = await prisma.jobCard.update({
      where: { id: jobCardId },
      data: updateData,
      include: { customer: true, vehicle: true },
    });

    // Create automated timeline update
    const stageTitles: Record<string, string> = {
      VEHICLE_RECEIVED: 'Vehicle Received at Studio Bay',
      INITIAL_INSPECTION: 'Vehicle Initial Inspection in Progress',
      WORK_APPROVAL: 'Work Scope Approved & Ready for Bay Prep',
      PREPARATION: 'Deep Decontamination & Paint Prep Started',
      IN_PROGRESS: 'Precision Detailing / Customization in Progress',
      QUALITY_CHECK: 'SOP Quality Assurance & Inspection',
      REWORK_REQUIRED: 'Targeted Touch-up & Correction Underway',
      FINAL_INSPECTION: 'Final Studio Quality Check Completed',
      READY_FOR_DELIVERY: 'Vehicle Ready for Handover & Delivery',
      DELIVERED: 'Vehicle Handed Over to Client',
    };

    await prisma.projectUpdate.create({
      data: {
        jobCardId,
        stage: newStage,
        title: stageTitles[newStage] || `Stage updated: ${newStage}`,
        description: notes || `Vehicle progression marked as ${newStage.replace(/_/g, ' ')} by workshop team.`,
        mediaFiles: JSON.stringify([]),
        uploadedBy: 'Workshop Operations',
        isCustomerVisible: true,
      },
    });

    if (notifyCustomer) {
      await prisma.communicationLog.create({
        data: {
          tenantId: currentJob.tenantId,
          recipient: currentJob.customer.phone,
          channel: 'WHATSAPP',
          template: 'stage_update',
          content: `AutoStudio 360 Update: Your ${currentJob.vehicle.brand} ${currentJob.vehicle.model} (${currentJob.vehicle.registrationNumber}) has progressed to "${newStage.replace(/_/g, ' ')}". Track progress: http://localhost:5173/track/${currentJob.trackingToken}`,
          status: 'SIMULATED',
          relatedId: jobCardId,
        },
      });
    }

    return updated;
  }

  /**
   * Add photo/video work progress update
   */
  static async addProjectUpdate(tenantId: string, jobCardId: string, data: {
    stage?: string;
    title: string;
    description: string;
    mediaFiles?: any;
    uploadedBy?: string;
    isCustomerVisible?: boolean;
    customerApprovalReq?: boolean;
    sendNotification?: boolean;
  }) {
    const jobCard = await prisma.jobCard.findFirst({
      where: { id: jobCardId, tenantId },
      include: { customer: true, vehicle: true },
    });
    if (!jobCard) throw new Error('Job Card not found');

    const update = await prisma.projectUpdate.create({
      data: {
        jobCardId,
        stage: data.stage || jobCard.status,
        title: data.title,
        description: data.description,
        mediaFiles: typeof data.mediaFiles === 'string' ? data.mediaFiles : JSON.stringify(data.mediaFiles || []),
        uploadedBy: data.uploadedBy || 'Technician',
        isCustomerVisible: data.isCustomerVisible !== false,
        customerApprovalReq: Boolean(data.customerApprovalReq),
      },
    });

    if (data.sendNotification && data.isCustomerVisible !== false) {
      await prisma.communicationLog.create({
        data: {
          tenantId: jobCard.tenantId,
          recipient: jobCard.customer.phone,
          channel: 'WHATSAPP',
          template: 'new_media_update',
          content: `New update for your ${jobCard.vehicle.model} (${jobCard.vehicle.registrationNumber}): "${data.title}". View live photos: http://localhost:5173/track/${jobCard.trackingToken}`,
          status: 'SIMULATED',
          relatedId: jobCardId,
        },
      });
    }

    return update;
  }
}

