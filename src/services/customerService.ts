import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';

export interface CreateVehicleInput {
  type: string;
  brand: string;
  model: string;
  variant?: string;
  year?: number;
  color?: string;
  registrationNumber: string;
  fuelType?: string;
  odometer?: number;
  photos?: string[];
}

export interface CreateCustomerInput {
  name: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  city?: string;
  area?: string;
  address?: string;
  avatarUrl?: string;
  customerType?: string;
  notes?: string;
  vehicle?: CreateVehicleInput;
}

export class CustomerService {
  /**
   * List customers with search, filtering, and 360 summary statistics
   */
  static async listCustomers(tenantId: string, search?: string, customerType?: string) {
    const where: Prisma.CustomerWhereInput = { tenantId };

    if (customerType && customerType !== 'ALL') {
      where.customerType = customerType;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { customerCode: { contains: q, mode: 'insensitive' } },
        {
          vehicles: {
            some: {
              OR: [
                { registrationNumber: { contains: q, mode: 'insensitive' } },
                { model: { contains: q, mode: 'insensitive' } },
                { brand: { contains: q, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      include: {
        vehicles: true,
        jobCards: {
          select: { id: true, status: true, estimatedDeliveryDate: true, createdAt: true },
        },
        leads: {
          select: { id: true, enquiryNumber: true, status: true, requiredService: true },
        },
        invoices: {
          select: { totalAmount: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return customers.map((c) => {
      const completedJobs = c.jobCards.filter((j) => j.status === 'DELIVERED').length;
      const activeJobs = c.jobCards.filter((j) => j.status !== 'DELIVERED').length;
      const totalEnquiries = c.leads.length;

      // Calculate lifetime value from paid/issued invoices or c.lifetimeValue
      const calculatedLtv = c.invoices.reduce((acc, inv) => acc + Number(inv.totalAmount || 0), 0);
      const ltv = Math.max(Number(c.lifetimeValue || 0), calculatedLtv);

      // Last visit date from most recent job card or created date
      const sortedJobs = [...c.jobCards].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const lastVisit = sortedJobs.length > 0 ? sortedJobs[0].createdAt : c.createdAt;

      return {
        id: c.id,
        customerCode: c.customerCode || `AS-CUST-${c.id.slice(0, 6).toUpperCase()}`,
        name: c.name,
        phone: c.phone,
        whatsapp: c.whatsapp,
        email: c.email,
        city: c.city || 'Coimbatore',
        area: c.area,
        address: c.address,
        avatarUrl: c.avatarUrl,
        customerType: c.customerType,
        notes: c.notes,
        vehicleCount: c.vehicles.length,
        vehicles: c.vehicles,
        totalEnquiries,
        completedJobs,
        activeJobs,
        lifetimeValue: ltv,
        lastVisit,
        createdAt: c.createdAt,
      };
    });
  }

  /**
   * Fetch complete Customer 360 profile with all relational modules
   */
  static async getCustomer360(tenantId: string, customerId: string) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId },
      include: {
        vehicles: {
          include: {
            jobCards: {
              include: {
                serviceItems: true,
              },
              orderBy: { createdAt: 'desc' },
              take: 5,
            },
          },
        },
        jobCards: {
          include: {
            vehicle: true,
            serviceItems: true,
            tasks: true,
            projectUpdates: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        invoices: {
          include: { payments: true },
          orderBy: { createdAt: 'desc' },
        },
        quotations: {
          include: {
            vehicle: true,
            items: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        warranties: {
          include: { vehicle: true },
        },
        leads: {
          include: { leadActivities: { take: 3, orderBy: { createdAt: 'desc' } } },
          orderBy: { createdAt: 'desc' },
        },
        tickets: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      throw new Error('Customer not found');
    }

    // Extract all unique purchased services across customer's job cards and accepted quotations
    const purchasedServices: any[] = [];
    customer.jobCards.forEach((jc) => {
      if (jc.serviceItems && jc.serviceItems.length > 0) {
        jc.serviceItems.forEach((si) => {
          purchasedServices.push({
            id: si.id,
            serviceName: si.serviceName,
            category: si.category,
            imageUrl: si.imageUrl,
            productBrand: si.productBrand,
            package: si.package,
            serviceAmount: Number(si.labourCharge) + Number(si.materialCharge),
            warranty: si.warranty,
            jobCardNumber: jc.jobCardNumber,
            date: jc.startDate,
            completionStatus: jc.status,
          });
        });
      }
    });

    // Also parse quotation items for approved quotes if not in jobCards
    customer.quotations
      .filter((q) => q.status === 'APPROVED')
      .forEach((q) => {
        q.items.forEach((qi) => {
          if (!purchasedServices.some((ps) => ps.serviceName === qi.serviceName)) {
            purchasedServices.push({
              id: qi.id,
              serviceName: qi.serviceName,
              category: 'CAR_DETAILING',
              serviceAmount: Number(qi.totalPrice),
              jobCardNumber: `Quotation ${q.quotationNumber}`,
              date: q.createdAt,
              completionStatus: 'APPROVED',
            });
          }
        });
      });

    // Summary calculations
    const totalInvoiced = customer.invoices.reduce((acc, inv) => acc + Number(inv.totalAmount || 0), 0);
    const totalPaid = customer.invoices.reduce(
      (acc, inv) => acc + inv.payments.reduce((pAcc, p) => pAcc + Number(p.amount || 0), 0),
      0
    );
    const outstandingBalance = Math.max(0, totalInvoiced - totalPaid);

    return {
      ...customer,
      customerCode: customer.customerCode || `AS-CUST-${customer.id.slice(0, 6).toUpperCase()}`,
      lifetimeValue: Math.max(Number(customer.lifetimeValue || 0), totalInvoiced),
      totalInvoiced,
      totalPaid,
      outstandingBalance,
      purchasedServices,
      totalCompletedJobs: customer.jobCards.filter((j) => j.status === 'DELIVERED').length,
    };
  }

  /**
   * Create customer with optional initial vehicle atomically
   */
  static async createCustomer(tenantId: string, input: CreateCustomerInput) {
    if (!input.name || !input.phone) {
      throw new Error('Customer name and phone number are required');
    }

    const existing = await prisma.customer.findUnique({
      where: {
        tenantId_phone: {
          tenantId,
          phone: input.phone.trim(),
        },
      },
    });

    if (existing) {
      throw new Error(`Customer with phone ${input.phone} already exists in this studio workspace`);
    }

    return prisma.$transaction(async (tx) => {
      const count = await tx.customer.count({ where: { tenantId } });
      const customerCode = `AS-CUST-${(count + 1001).toString()}`;

      const customer = await tx.customer.create({
        data: {
          tenantId,
          customerCode,
          name: input.name.trim(),
          phone: input.phone.trim(),
          whatsapp: input.whatsapp ? input.whatsapp.trim() : input.phone.trim(),
          email: input.email ? input.email.trim() : null,
          city: input.city || 'Coimbatore',
          area: input.area || null,
          address: input.address || null,
          avatarUrl: input.avatarUrl || null,
          customerType: input.customerType || 'REGULAR',
          notes: input.notes || null,
        },
      });

      let vehicle = null;
      if (input.vehicle && input.vehicle.registrationNumber) {
        const reg = input.vehicle.registrationNumber.trim().toUpperCase();
        const existingVehicle = await tx.vehicle.findUnique({
          where: {
            tenantId_registrationNumber: {
              tenantId,
              registrationNumber: reg,
            },
          },
        });

        if (existingVehicle) {
          throw new Error(`Vehicle with plate ${reg} already registered in this workspace`);
        }

        vehicle = await tx.vehicle.create({
          data: {
            tenantId,
            customerId: customer.id,
            type: input.vehicle.type || 'CAR',
            brand: input.vehicle.brand.trim(),
            model: input.vehicle.model.trim(),
            variant: input.vehicle.variant || null,
            year: input.vehicle.year ? Number(input.vehicle.year) : 2024,
            color: input.vehicle.color || 'Black Metallic',
            registrationNumber: reg,
            fuelType: input.vehicle.fuelType || 'Petrol',
            odometer: input.vehicle.odometer ? Number(input.vehicle.odometer) : null,
            photos: input.vehicle.photos ? JSON.stringify(input.vehicle.photos) : null,
          },
        });
      }

      return { customer, vehicle };
    });
  }

  /**
   * Add a new vehicle to an existing customer
   */
  static async addVehicle(tenantId: string, customerId: string, vehicle: CreateVehicleInput) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId },
    });
    if (!customer) throw new Error('Customer not found');

    const reg = vehicle.registrationNumber.trim().toUpperCase();
    const existing = await prisma.vehicle.findUnique({
      where: { tenantId_registrationNumber: { tenantId, registrationNumber: reg } },
    });
    if (existing) {
      throw new Error(`Vehicle ${reg} is already registered in this workspace`);
    }

    return prisma.vehicle.create({
      data: {
        tenantId,
        customerId,
        type: vehicle.type || 'CAR',
        brand: vehicle.brand.trim(),
        model: vehicle.model.trim(),
        variant: vehicle.variant || null,
        year: vehicle.year ? Number(vehicle.year) : 2024,
        color: vehicle.color || 'Black',
        registrationNumber: reg,
        fuelType: vehicle.fuelType || 'Petrol',
        odometer: vehicle.odometer ? Number(vehicle.odometer) : null,
        photos: vehicle.photos ? JSON.stringify(vehicle.photos) : null,
      },
    });
  }

  /**
   * Safe duplicate detection and merge workflow with audit trail
   */
  static async mergeCustomers(tenantId: string, primaryCustomerId: string, secondaryCustomerId: string, mergeReason?: string) {
    if (primaryCustomerId === secondaryCustomerId) {
      throw new Error('Primary and secondary customers must be different');
    }

    const [primary, secondary] = await Promise.all([
      prisma.customer.findFirst({ where: { id: primaryCustomerId, tenantId }, include: { vehicles: true } }),
      prisma.customer.findFirst({ where: { id: secondaryCustomerId, tenantId }, include: { vehicles: true } }),
    ]);

    if (!primary || !secondary) {
      throw new Error('Both customers must exist in this workspace');
    }

    return prisma.$transaction(async (tx) => {
      // 1. Reassign secondary customer's vehicles to primary
      await tx.vehicle.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 2. Reassign job cards
      await tx.jobCard.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 3. Reassign quotations
      await tx.quotation.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 4. Reassign invoices
      await tx.invoice.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 5. Reassign warranties
      await tx.warranty.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 6. Reassign leads
      await tx.lead.updateMany({
        where: { customerId: secondary.id },
        data: { customerId: primary.id },
      });

      // 7. Update primary customer's audit notes & combine lifetime value
      const combinedLtv = new Prisma.Decimal(primary.lifetimeValue).add(new Prisma.Decimal(secondary.lifetimeValue));
      const auditNote = `[Customer Merged ${new Date().toISOString().slice(0, 10)}]: Merged record of ${secondary.name} (${secondary.phone}, ID: ${secondary.id}). Reason: ${mergeReason || 'Duplicate customer consolidation'}`;

      await tx.customer.update({
        where: { id: primary.id },
        data: {
          lifetimeValue: combinedLtv,
          notes: primary.notes ? `${primary.notes}\n${auditNote}` : auditNote,
        },
      });

      // 8. Delete the secondary customer record
      await tx.customer.delete({
        where: { id: secondary.id },
      });

      return {
        success: true,
        primaryCustomerId: primary.id,
        mergedName: primary.name,
        mergedPhone: secondary.phone,
      };
    });
  }
}
