import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';

export interface RequestedServiceItem {
  serviceId?: string;
  serviceName: string;
  category?: string;
  package?: string;
  imageUrl?: string;
  brandPreference?: string;
  warrantyMonths?: number;
  estimatedAmount?: number;
  remarks?: string;
}

export interface CreateLeadInput {
  customerName: string;
  phone: string;
  customerId?: string | null;
  customerWhatsapp?: string | null;
  email?: string | null;
  city?: string | null;
  area?: string | null;
  preferredContact?: string;
  vehicleType?: string;
  vehicleCategory?: string | null;
  vehicleBrand?: string | null;
  vehicleModel?: string | null;
  vehicleRegistration?: string | null;
  vehicleYear?: number | null;
  vehicleColor?: string | null;
  vehicleCondition?: string | null;
  requiredService: string;
  requestedServices?: RequestedServiceItem[] | string;
  budget?: number | string | null;
  source?: string;
  campaignName?: string | null;
  stage?: string;
  assignedTo?: string | null;
  priority?: string;
  expectedConversionDate?: Date | string | null;
  nextFollowUpDate?: Date | string | null;
  specialInstructions?: string | null;
  pickupDrop?: boolean;
  preferredAppointmentDate?: Date | string | null;
  notes?: string | null;
}

export interface LeadFilterOptions {
  status?: string;
  source?: string;
  priority?: string;
  search?: string;
}

export const CANONICAL_STAGES = [
  'NEW_ENQUIRY',
  'CONTACTED',
  'QUALIFIED',
  'BAY_CONSULTATION',
  'QUOTATION_SENT',
  'NEGOTIATION',
  'WON_BOOKED',
  'LOST',
] as const;

export function toCanonicalStage(statusOrStage?: string | null): string {
  if (!statusOrStage) return 'NEW_ENQUIRY';
  const s = statusOrStage.toUpperCase().trim();
  if (s === 'NEW' || s === 'NEW_ENQUIRY') return 'NEW_ENQUIRY';
  if (s === 'CONSULTATION' || s === 'BAY_CONSULTATION') return 'BAY_CONSULTATION';
  if (s === 'WON' || s === 'WON_BOOKED') return 'WON_BOOKED';
  return s;
}

export function toDbStage(stageOrStatus?: string | null): string {
  if (!stageOrStatus) return 'NEW';
  const s = stageOrStatus.toUpperCase().trim();
  if (s === 'NEW_ENQUIRY' || s === 'NEW') return 'NEW';
  if (s === 'BAY_CONSULTATION' || s === 'CONSULTATION') return 'CONSULTATION';
  if (s === 'WON_BOOKED' || s === 'WON') return 'WON';
  return s;
}

export class CRMService {
  /**
   * Format lead for JSON response
   */
  static formatLead(lead: any) {
    let parsedServices: RequestedServiceItem[] = [];
    if (lead.requestedServices) {
      try {
        parsedServices = typeof lead.requestedServices === 'string'
          ? JSON.parse(lead.requestedServices)
          : lead.requestedServices;
      } catch {
        parsedServices = [];
      }
    }

    const canonicalStage = toCanonicalStage(lead.stage || lead.status);
    return {
      ...lead,
      stage: canonicalStage,
      status: lead.status || canonicalStage,
      rawStatus: lead.status,
      budget: lead.budget ? Number(lead.budget) : null,
      requestedServices: parsedServices,
    };
  }

  /**
   * List all leads for tenant with optional filters
   */
  static async listLeads(tenantId: string, options: LeadFilterOptions = {}) {
    const where: Prisma.LeadWhereInput = { tenantId };

    if (options.status && options.status !== 'ALL') {
      const canonical = toCanonicalStage(options.status);
      const dbVal = toDbStage(options.status);
      where.status = { in: Array.from(new Set([options.status, canonical, dbVal])) };
    }
    if (options.source && options.source !== 'ALL') where.source = options.source;
    if (options.priority && options.priority !== 'ALL') where.priority = options.priority;

    if (options.search && options.search.trim()) {
      const q = options.search.trim();
      where.OR = [
        { customerName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { enquiryNumber: { contains: q, mode: 'insensitive' } },
        { vehicleModel: { contains: q, mode: 'insensitive' } },
        { vehicleRegistration: { contains: q, mode: 'insensitive' } },
        { requiredService: { contains: q, mode: 'insensitive' } },
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true, customerType: true, avatarUrl: true } },
        leadActivities: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: { createdAt: 'desc' },
    });

    return leads.map(this.formatLead);
  }

  /**
   * Get single lead full detail workspace
   */
  static async getLeadById(tenantId: string, id: string) {
    const lead = await prisma.lead.findFirst({
      where: { id, tenantId },
      include: {
        customer: {
          include: {
            vehicles: true,
            jobCards: { take: 5, orderBy: { createdAt: 'desc' } },
            quotations: { take: 5, orderBy: { createdAt: 'desc' } },
          },
        },
        leadActivities: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!lead) throw new Error('Enquiry not found');
    return this.formatLead(lead);
  }

  /**
   * Find duplicate active lead within tenant
   */
  static async findDuplicateLead(tenantId: string, phone: string, email?: string | null) {
    const orConditions: Prisma.LeadWhereInput[] = [{ phone: phone.trim() }];
    if (email && email.trim()) {
      orConditions.push({ email: email.trim() });
    }

    return prisma.lead.findFirst({
      where: {
        tenantId,
        OR: orConditions,
        status: { notIn: ['WON', 'LOST'] },
      },
    });
  }

  /**
   * Create a new lead with duplicate check, auto enquiry number, and activity logging
   */
  static async createLead(tenantId: string, input: CreateLeadInput) {
    if (!input.customerName || !input.phone || !input.requiredService) {
      throw new Error('Customer name, phone and required service are required');
    }

    const existing = await this.findDuplicateLead(tenantId, input.phone, input.email);
    if (existing) {
      await prisma.lead.update({
        where: { id: existing.id },
        data: {
          notes: existing.notes
            ? `${existing.notes}\n[Repeated Enquiry ${new Date().toISOString().slice(0, 10)}]: Interested in ${input.requiredService}`
            : `[Repeated Enquiry ${new Date().toISOString().slice(0, 10)}]: Interested in ${input.requiredService}`,
          priority: 'HIGH',
        },
      });

      await prisma.leadActivity.create({
        data: {
          leadId: existing.id,
          type: 'NOTE',
          summary: 'Repeat Enquiry Captured',
          details: `Customer submitted additional enquiry for ${input.requiredService}`,
          author: 'System Lead Capture',
        },
      });

      return { lead: this.formatLead(existing), isDuplicate: true };
    }

    const count = await prisma.lead.count({ where: { tenantId } });
    const enquiryNumber = `ENQ-26-${(count + 1001).toString()}`;

    const budgetDecimal = input.budget ? new Prisma.Decimal(input.budget) : null;
    const conversionDate = input.expectedConversionDate ? new Date(input.expectedConversionDate) : null;
    const followUpDate = input.nextFollowUpDate ? new Date(input.nextFollowUpDate) : null;
    const appointmentDate = input.preferredAppointmentDate ? new Date(input.preferredAppointmentDate) : null;

    let requestedServicesJson: string | null = null;
    if (input.requestedServices) {
      requestedServicesJson = typeof input.requestedServices === 'string'
        ? input.requestedServices
        : JSON.stringify(input.requestedServices);
    } else {
      // Default to array containing requiredService
      requestedServicesJson = JSON.stringify([
        {
          serviceName: input.requiredService,
          category: input.vehicleType === 'BIKE' ? 'BIKE_DETAILING' : 'CAR_DETAILING',
          estimatedAmount: input.budget ? Number(input.budget) : 0,
        },
      ]);
    }

    // Try linking to existing Customer by phone if present
    let linkedCustomerId = input.customerId || null;
    if (!linkedCustomerId) {
      const existingCustomer = await prisma.customer.findUnique({
        where: { tenantId_phone: { tenantId, phone: input.phone.trim() } },
      });
      if (existingCustomer) linkedCustomerId = existingCustomer.id;
    }

    const lead = await prisma.lead.create({
      data: {
        tenantId,
        enquiryNumber,
        customerId: linkedCustomerId,
        customerName: input.customerName.trim(),
        phone: input.phone.trim(),
        customerWhatsapp: input.customerWhatsapp ? input.customerWhatsapp.trim() : input.phone.trim(),
        email: input.email ? input.email.trim() : null,
        city: input.city || 'Coimbatore',
        area: input.area || null,
        preferredContact: input.preferredContact || 'PHONE',
        vehicleType: input.vehicleType || 'CAR',
        vehicleCategory: input.vehicleCategory || (input.vehicleType === 'BIKE' ? 'PREMIUM_BIKE' : 'SEDAN'),
        vehicleBrand: input.vehicleBrand || (input.vehicleModel ? input.vehicleModel.split(' ')[0] : null),
        vehicleModel: input.vehicleModel ? input.vehicleModel.trim() : null,
        vehicleRegistration: input.vehicleRegistration ? input.vehicleRegistration.trim().toUpperCase() : null,
        vehicleYear: input.vehicleYear ? Number(input.vehicleYear) : 2024,
        vehicleColor: input.vehicleColor || 'Black Metallic',
        vehicleCondition: input.vehicleCondition || 'GOOD',
        requiredService: input.requiredService.trim(),
        requestedServices: requestedServicesJson,
        budget: budgetDecimal,
        source: input.source || 'WALK_IN',
        status: input.stage || (input as any).status || 'NEW',
        campaignName: input.campaignName || null,
        assignedTo: input.assignedTo || 'Sales Advisor',
        priority: input.priority || 'MEDIUM',
        expectedConversionDate: conversionDate,
        nextFollowUpDate: followUpDate,
        lastInteractionDate: new Date(),
        specialInstructions: input.specialInstructions || null,
        pickupDrop: Boolean(input.pickupDrop),
        preferredAppointmentDate: appointmentDate,
        notes: input.notes || null,
      },
    });

    // Record initial Lead Activity
    await prisma.leadActivity.create({
      data: {
        leadId: lead.id,
        type: 'NOTE',
        summary: 'Enquiry Received',
        details: `Initial enquiry via ${lead.source} for ${lead.requiredService}. Assigned to ${lead.assignedTo}.`,
        author: lead.assignedTo || 'Lead Router',
      },
    });

    // Record welcome communication log
    await prisma.communicationLog.create({
      data: {
        tenantId,
        recipient: lead.phone,
        channel: 'WHATSAPP',
        template: 'lead_welcome_acknowledgement',
        content: `Hi ${lead.customerName}, thank you for contacting AutoStudio 360 regarding ${lead.requiredService} for your ${lead.vehicleModel || 'vehicle'}. Enquiry #${enquiryNumber} assigned to ${lead.assignedTo}.`,
        status: 'SIMULATED',
        relatedId: lead.id,
      },
    });

    return { lead: this.formatLead(lead), isDuplicate: false };
  }

  /**
   * Update lead stage/status with activity log
   */
  static async updateLeadStatus(tenantId: string, leadId: string, status: string, lostReason?: string | null, author: string = 'Sales Executive') {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });
    if (!lead) throw new Error('Lead not found');

    const canonical = toCanonicalStage(status);
    const dbStatus = toDbStage(status);

    const updated = await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: dbStatus,
        lostReason: lostReason || null,
        lastInteractionDate: new Date(),
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        leadActivities: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    });

    await prisma.leadActivity.create({
      data: {
        leadId,
        type: 'STAGE_CHANGE',
        summary: `Stage updated to ${canonical.replace(/_/g, ' ')}`,
        details: lostReason ? `Reason: ${lostReason}` : `Advanced to ${canonical} by ${author}`,
        author,
      },
    });

    return this.formatLead(updated);
  }

  /**
   * Update lead attributes
   */
  static async updateLead(tenantId: string, leadId: string, data: Partial<CreateLeadInput>) {
    const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
    if (!lead) throw new Error('Lead not found');

    const updateData: any = { lastInteractionDate: new Date() };
    if (data.customerName !== undefined) updateData.customerName = data.customerName.trim();
    if (data.phone !== undefined) updateData.phone = data.phone.trim();
    if (data.email !== undefined) updateData.email = data.email ? data.email.trim() : null;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.area !== undefined) updateData.area = data.area;
    if (data.vehicleType !== undefined) updateData.vehicleType = data.vehicleType;
    if (data.vehicleCategory !== undefined) updateData.vehicleCategory = data.vehicleCategory;
    if (data.vehicleModel !== undefined) updateData.vehicleModel = data.vehicleModel;
    if (data.vehicleRegistration !== undefined) updateData.vehicleRegistration = data.vehicleRegistration ? data.vehicleRegistration.trim().toUpperCase() : null;
    if (data.vehicleColor !== undefined) updateData.vehicleColor = data.vehicleColor;
    if (data.vehicleCondition !== undefined) updateData.vehicleCondition = data.vehicleCondition;
    if (data.requiredService !== undefined) updateData.requiredService = data.requiredService;
    if (data.budget !== undefined) updateData.budget = data.budget ? new Prisma.Decimal(data.budget) : null;
    if (data.priority !== undefined) updateData.priority = data.priority;
    if (data.assignedTo !== undefined) updateData.assignedTo = data.assignedTo;
    if (data.specialInstructions !== undefined) updateData.specialInstructions = data.specialInstructions;
    if (data.pickupDrop !== undefined) updateData.pickupDrop = Boolean(data.pickupDrop);
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.requestedServices !== undefined) {
      updateData.requestedServices = typeof data.requestedServices === 'string'
        ? data.requestedServices
        : JSON.stringify(data.requestedServices);
    }
    if (data.nextFollowUpDate !== undefined) {
      updateData.nextFollowUpDate = data.nextFollowUpDate ? new Date(data.nextFollowUpDate) : null;
    }

    const updated = await prisma.lead.update({
      where: { id: leadId },
      data: updateData,
    });

    return this.formatLead(updated);
  }

  /**
   * Add communication or note to Lead Activity Timeline
   */
  static async addActivity(tenantId: string, leadId: string, data: { type: string; summary: string; details?: string; author?: string }) {
    const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
    if (!lead) throw new Error('Lead not found');

    const activity = await prisma.leadActivity.create({
      data: {
        leadId,
        type: data.type || 'NOTE',
        summary: data.summary,
        details: data.details || null,
        author: data.author || 'Sales Executive',
      },
    });

    await prisma.lead.update({
      where: { id: leadId },
      data: { lastInteractionDate: new Date() },
    });

    return activity;
  }

  /**
   * Convert Lead into Customer & Vehicle without duplicating existing customers
   */
  static async convertLeadToCustomer(tenantId: string, leadId: string) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });
    if (!lead) throw new Error('Lead not found');

    return prisma.$transaction(async (tx) => {
      // 1. Check if customer already exists by phone
      let customer = await tx.customer.findUnique({
        where: { tenantId_phone: { tenantId, phone: lead.phone.trim() } },
      });

      if (!customer) {
        const custCount = await tx.customer.count({ where: { tenantId } });
        const customerCode = `AS-CUST-${(custCount + 1001).toString()}`;

        customer = await tx.customer.create({
          data: {
            tenantId,
            customerCode,
            name: lead.customerName,
            phone: lead.phone.trim(),
            whatsapp: lead.customerWhatsapp || lead.phone.trim(),
            email: lead.email,
            city: lead.city || 'Coimbatore',
            area: lead.area,
            customerType: lead.customerType || 'REGULAR',
            notes: `Converted from enquiry ${lead.enquiryNumber || ''} (${lead.source}). Initial service: ${lead.requiredService}`,
          },
        });
      }

      // 2. Register vehicle under customer if not already registered
      const regNumber = lead.vehicleRegistration
        ? lead.vehicleRegistration.trim().toUpperCase()
        : `KA-05-AS-${Math.floor(1000 + Math.random() * 9000)}`;

      let vehicle = await tx.vehicle.findUnique({
        where: { tenantId_registrationNumber: { tenantId, registrationNumber: regNumber } },
      });

      if (!vehicle) {
        vehicle = await tx.vehicle.create({
          data: {
            tenantId,
            customerId: customer.id,
            type: lead.vehicleType || 'CAR',
            brand: lead.vehicleBrand || (lead.vehicleModel ? lead.vehicleModel.split(' ')[0] : 'AutoStudio'),
            model: lead.vehicleModel || 'Special Edition',
            registrationNumber: regNumber,
            color: lead.vehicleColor || 'Black Metallic',
            year: lead.vehicleYear || 2024,
          },
        });
      }

      // 3. Mark lead as WON and link customer
      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: {
          status: 'WON',
          customerId: customer.id,
          convertedCustomerId: customer.id,
          lastInteractionDate: new Date(),
        },
      });

      // 4. Log conversion activity
      await tx.leadActivity.create({
        data: {
          leadId: lead.id,
          type: 'STAGE_CHANGE',
          summary: 'Enquiry Won & Converted to Customer',
          details: `Registered Customer ID: ${customer.id}, Vehicle: ${vehicle.registrationNumber} (${vehicle.brand} ${vehicle.model})`,
          author: 'Studio Sales Operations',
        },
      });

      // 5. Automated welcome WhatsApp log
      await tx.communicationLog.create({
        data: {
          tenantId,
          recipient: lead.phone,
          channel: 'WHATSAPP',
          template: 'lead_converted',
          content: `Welcome to AutoStudio 360, ${customer.name}! Your client profile and vehicle (${vehicle.brand} ${vehicle.model} - ${vehicle.registrationNumber}) are officially registered.`,
          status: 'SIMULATED',
          relatedId: customer.id,
        },
      });

      return {
        success: true,
        customer,
        vehicle,
        lead: this.formatLead(updatedLead),
      };
    });
  }

  /**
   * Sales performance metrics
   */
  static async getSalesPerformance(tenantId: string) {
    const leads = await prisma.lead.findMany({
      where: { tenantId },
      select: { id: true, status: true, budget: true, source: true },
    });

    const total = leads.length;
    const won = leads.filter((l) => l.status === 'WON').length;
    const lost = leads.filter((l) => l.status === 'LOST').length;
    const inPipeline = total - won - lost;
    const conversionRate = total > 0 ? Math.round((won / total) * 100) : 0;

    const pipelineValue = leads
      .filter((l) => l.status !== 'LOST')
      .reduce((acc, l) => acc + (l.budget ? Number(l.budget) : 0), 0);

    return {
      totalLeads: total,
      wonLeads: won,
      lostLeads: lost,
      inPipeline,
      conversionRate,
      pipelineValue,
    };
  }
}
