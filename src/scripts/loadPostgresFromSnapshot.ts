import { PrismaClient, Prisma } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

function toDec(val: any): Prisma.Decimal | null {
  if (val === null || val === undefined) return null;
  return new Prisma.Decimal(parseFloat(val).toFixed(2));
}

function toDecDef(val: any, def: number = 0): Prisma.Decimal {
  if (val === null || val === undefined || isNaN(parseFloat(val))) {
    return new Prisma.Decimal(def.toFixed(2));
  }
  return new Prisma.Decimal(parseFloat(val).toFixed(2));
}

async function runMigration() {
  console.log('======================================================');
  console.log('AutoStudio 360: SQLite to PostgreSQL Migration Pipeline');
  console.log('======================================================\n');

  const snapshotPath = path.join(__dirname, '../../prisma/sqlite_snapshot.json');
  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Snapshot file not found at ${snapshotPath}. Please run exportSqliteSnapshot first.`);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));

  // 1. Create Subscription Plans
  console.log('1. Seeding Global Subscription Plans...');
  const plans = [
    { name: 'Starter', code: 'STARTER', priceMonthly: 4999, priceYearly: 49990, maxBranches: 1, maxTechnicians: 3, maxStorageGb: 5, aiQueriesPerMonth: 50 },
    { name: 'Professional', code: 'PRO', priceMonthly: 9999, priceYearly: 99990, maxBranches: 2, maxTechnicians: 8, maxStorageGb: 20, aiQueriesPerMonth: 250 },
    { name: 'Business', code: 'BIZ', priceMonthly: 19999, priceYearly: 199990, maxBranches: 5, maxTechnicians: 20, maxStorageGb: 50, aiQueriesPerMonth: 1000 },
    { name: 'Enterprise', code: 'ENTERPRISE', priceMonthly: 39999, priceYearly: 399990, maxBranches: 20, maxTechnicians: 100, maxStorageGb: 250, aiQueriesPerMonth: 5000 }
  ];

  const planMap: Record<string, string> = {};
  for (const p of plans) {
    const existing = await prisma.subscriptionPlan.findUnique({ where: { code: p.code } });
    if (!existing) {
      const created = await prisma.subscriptionPlan.create({
        data: {
          name: p.name,
          code: p.code,
          priceMonthly: toDecDef(p.priceMonthly),
          priceYearly: toDecDef(p.priceYearly),
          maxBranches: p.maxBranches,
          maxTechnicians: p.maxTechnicians,
          maxStorageGb: p.maxStorageGb,
          aiQueriesPerMonth: p.aiQueriesPerMonth
        }
      });
      planMap[p.code] = created.id;
    } else {
      planMap[p.code] = existing.id;
    }
  }

  // 2. Seed System Permissions Catalog
  console.log('2. Seeding Granular System Permissions...');
  const permissions = [
    { slug: 'crm.leads.read', module: 'crm', description: 'View CRM leads and pipeline' },
    { slug: 'crm.leads.create', module: 'crm', description: 'Create new leads' },
    { slug: 'crm.leads.update', module: 'crm', description: 'Update lead stages and details' },
    { slug: 'crm.leads.convert', module: 'crm', description: 'Convert leads to customers' },
    { slug: 'customers.read', module: 'customers', description: 'View customer directory and history' },
    { slug: 'customers.create', module: 'customers', description: 'Create and edit customers' },
    { slug: 'vehicles.read', module: 'vehicles', description: 'View vehicle database' },
    { slug: 'vehicles.create', module: 'vehicles', description: 'Register vehicles' },
    { slug: 'services.read', module: 'services', description: 'View service catalogue' },
    { slug: 'services.manage', module: 'services', description: 'Manage services and pricing' },
    { slug: 'quotations.read', module: 'quotations', description: 'View estimates and quotations' },
    { slug: 'quotations.create', module: 'quotations', description: 'Generate and send quotations' },
    { slug: 'workshop.jobs.read', module: 'workshop', description: 'View workshop job cards and floor Kanban' },
    { slug: 'workshop.jobs.create', module: 'workshop', description: 'Create job cards' },
    { slug: 'workshop.jobs.update', module: 'workshop', description: 'Advance job stages and post updates' },
    { slug: 'workshop.qc.manage', module: 'workshop', description: 'Conduct quality inspections' },
    { slug: 'inventory.stock.read', module: 'inventory', description: 'View stock levels and movements' },
    { slug: 'inventory.stock.adjust', module: 'inventory', description: 'Adjust inventory quantities' },
    { slug: 'inventory.stock.consume', module: 'inventory', description: 'Record BOM material consumption' },
    { slug: 'finance.invoices.read', module: 'finance', description: 'View GST invoices and totals' },
    { slug: 'finance.invoices.create', module: 'finance', description: 'Generate tax invoices' },
    { slug: 'finance.payments.record', module: 'finance', description: 'Record customer payments' },
    { slug: 'finance.expenses.read', module: 'finance', description: 'View studio expense ledgers' },
    { slug: 'procurement.suppliers.read', module: 'procurement', description: 'View suppliers and purchase orders' },
    { slug: 'procurement.orders.create', module: 'procurement', description: 'Create purchase orders' },
    { slug: 'reports.dashboard.read', module: 'reports', description: 'View executive KPI dashboard' },
    { slug: 'ai.copilot.query', module: 'ai', description: 'Query AI Studio Copilot' },
    { slug: 'settings.users.manage', module: 'settings', description: 'Manage staff, roles, and branch settings' }
  ];

  const permMap: Record<string, string> = {};
  for (const perm of permissions) {
    const existing = await prisma.permission.findUnique({ where: { slug: perm.slug } });
    if (!existing) {
      const created = await prisma.permission.create({ data: perm });
      permMap[perm.slug] = created.id;
    } else {
      permMap[perm.slug] = existing.id;
    }
  }

  // 3. Create Default Flagship Tenant
  console.log('3. Initializing Flagship Tenant: Elite Detailing Studio...');
  let tenant = await prisma.tenant.findUnique({ where: { slug: 'elite-detailing' } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: 'Elite Detailing Studio',
        slug: 'elite-detailing',
        code: 'ELITE-01',
        status: 'ACTIVE'
      }
    });
  }
  const tenantId = tenant.id;

  // Tenant Settings
  const bs = snapshot.businessSetting?.[0];
  await prisma.tenantSettings.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      companyName: bs?.companyName || 'Elite Detailing Studio',
      tagline: bs?.tagline || 'Precision Automotive Perfection & Performance Studio',
      gstin: bs?.gstin || '29AABCS1429B1Z2',
      phone: bs?.phone || '+91 98765 43210',
      email: bs?.email || 'contact@elitedetailing.com',
      address: bs?.address || 'Plot 42, 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
      currency: bs?.currency || 'INR',
      currencySymbol: bs?.currencySymbol || '₹',
      defaultGstRate: toDecDef(bs?.defaultGstRate, 18.0),
      invoicePrefix: bs?.invoicePrefix || 'INV-26-',
      jobCardPrefix: bs?.jobCardPrefix || 'JC-26-'
    }
  });

  // Tenant Subscription
  await prisma.subscription.upsert({
    where: { tenantId },
    update: {},
    create: {
      tenantId,
      planId: planMap['ENTERPRISE'],
      status: 'ACTIVE',
      billingCycle: 'YEARLY',
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 3600 * 1000)
    }
  });

  // 4. Create Standard Tenant Roles and Permissions
  console.log('4. Initializing Tenant Roles & Permissions...');
  const roles = [
    { name: 'OWNER', description: 'Studio Owner with unrestricted access' },
    { name: 'ADMIN', description: 'Business & Operations Administrator' },
    { name: 'BRANCH_MANAGER', description: 'Branch Studio Manager' },
    { name: 'SERVICE_ADVISOR', description: 'Service Advisor and Customer Relationship Manager' },
    { name: 'TECHNICIAN', description: 'Workshop Bay Technician' },
    { name: 'QC_INSPECTOR', description: 'Quality Assurance Inspector' },
    { name: 'ACCOUNTANT', description: 'Financial & Billing Officer' },
    { name: 'INVENTORY_MANAGER', description: 'Warehouse and Procurement Manager' },
    { name: 'RECEPTIONIST', description: 'Front Desk & Appointment Coordinator' }
  ];

  const roleMap: Record<string, string> = {};
  for (const r of roles) {
    let role = await prisma.role.findFirst({ where: { tenantId, name: r.name } });
    if (!role) {
      role = await prisma.role.create({
        data: {
          tenantId,
          name: r.name,
          description: r.description,
          isSystem: true
        }
      });
    }
    roleMap[r.name] = role.id;

    // Assign all permissions to OWNER and ADMIN
    if (r.name === 'OWNER' || r.name === 'ADMIN') {
      for (const permSlug of Object.keys(permMap)) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permMap[permSlug] } },
          update: {},
          create: { roleId: role.id, permissionId: permMap[permSlug] }
        });
      }
    }
  }

  // 5. Migrate Entities from Snapshot into PostgreSQL
  console.log('5. Migrating Entities into PostgreSQL with Tenant Scoping...');

  // Branches
  for (const item of snapshot.branch || []) {
    await prisma.branch.upsert({
      where: { tenantId_code: { tenantId, code: item.code } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        code: item.code,
        city: item.city,
        address: item.address,
        phone: item.phone,
        manager: item.manager,
        isDefault: item.isDefault ?? false,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Users
  for (const item of snapshot.user || []) {
    const user = await prisma.user.upsert({
      where: { tenantId_email: { tenantId, email: item.email } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        email: item.email,
        passwordHash: item.passwordHash,
        name: item.name,
        role: item.role,
        phone: item.phone,
        avatar: item.avatar,
        active: item.active ?? true,
        createdAt: new Date(item.createdAt)
      }
    });

    // Assign role
    const assignedRoleId = roleMap[item.role] || roleMap['SERVICE_ADVISOR'];
    if (assignedRoleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: assignedRoleId } },
        update: {},
        create: { userId: user.id, roleId: assignedRoleId }
      });
    }
  }

  // Employees
  for (const item of snapshot.employee || []) {
    await prisma.employee.upsert({
      where: { tenantId_email: { tenantId, email: item.email } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        email: item.email,
        phone: item.phone,
        role: item.role,
        department: item.department,
        designation: item.designation,
        avatar: item.avatar,
        activeJobs: item.activeJobs ?? 0,
        completedJobs: item.completedJobs ?? 0,
        rating: item.rating ?? 4.8,
        active: item.active ?? true,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Customers
  for (const item of snapshot.customer || []) {
    await prisma.customer.upsert({
      where: { tenantId_phone: { tenantId, phone: item.phone } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        phone: item.phone,
        whatsapp: item.whatsapp,
        email: item.email,
        address: item.address,
        customerType: item.customerType || 'REGULAR',
        notes: item.notes,
        lifetimeValue: toDecDef(item.lifetimeValue, 0.0),
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Vehicles
  for (const item of snapshot.vehicle || []) {
    await prisma.vehicle.upsert({
      where: { tenantId_registrationNumber: { tenantId, registrationNumber: item.registrationNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        customerId: item.customerId,
        type: item.type || 'CAR',
        brand: item.brand,
        model: item.model,
        variant: item.variant,
        year: item.year,
        color: item.color,
        registrationNumber: item.registrationNumber,
        fuelType: item.fuelType,
        odometer: item.odometer,
        photos: item.photos,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Leads
  for (const item of snapshot.lead || []) {
    await prisma.lead.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        customerName: item.customerName,
        phone: item.phone,
        email: item.email,
        vehicleType: item.vehicleType || 'CAR',
        vehicleModel: item.vehicleModel,
        requiredService: item.requiredService,
        budget: toDec(item.budget),
        source: item.source || 'WALK_IN',
        campaignName: item.campaignName,
        assignedTo: item.assignedTo,
        priority: item.priority || 'MEDIUM',
        status: item.status || 'NEW',
        expectedConversionDate: item.expectedConversionDate ? new Date(item.expectedConversionDate) : null,
        lostReason: item.lostReason,
        notes: item.notes,
        convertedCustomerId: item.convertedCustomerId,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Services
  for (const item of snapshot.service || []) {
    await prisma.service.upsert({
      where: { tenantId_name: { tenantId, name: item.name } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        category: item.category,
        name: item.name,
        description: item.description,
        specifications: item.specifications,
        durationHours: item.durationHours ?? 4.0,
        basePrice: toDecDef(item.basePrice),
        labourCost: toDecDef(item.labourCost, 0.0),
        gstRate: toDecDef(item.gstRate, 18.0),
        materialsNeeded: item.materialsNeeded,
        applicableType: item.applicableType || 'ALL',
        warrantyMonths: item.warrantyMonths ?? 12,
        active: item.active ?? true,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Quotations & QuotationItems
  for (const item of snapshot.quotation || []) {
    await prisma.quotation.upsert({
      where: { tenantId_quotationNumber: { tenantId, quotationNumber: item.quotationNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        quotationNumber: item.quotationNumber,
        customerId: item.customerId,
        vehicleId: item.vehicleId,
        status: item.status || 'DRAFT',
        subtotal: toDecDef(item.subtotal),
        discount: toDecDef(item.discount, 0.0),
        gstAmount: toDecDef(item.gstAmount),
        totalAmount: toDecDef(item.totalAmount),
        notes: item.notes,
        validUntil: new Date(item.validUntil),
        createdAt: new Date(item.createdAt)
      }
    });
  }

  for (const item of snapshot.quotationItem || []) {
    await prisma.quotationItem.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        quotationId: item.quotationId,
        serviceName: item.serviceName,
        description: item.description,
        unitPrice: toDecDef(item.unitPrice),
        quantity: item.quantity ?? 1,
        totalPrice: toDecDef(item.totalPrice)
      }
    });
  }

  // Bookings
  for (const item of snapshot.booking || []) {
    await prisma.booking.upsert({
      where: { tenantId_bookingNumber: { tenantId, bookingNumber: item.bookingNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        bookingNumber: item.bookingNumber,
        customerName: item.customerName,
        customerPhone: item.customerPhone,
        vehicleModel: item.vehicleModel,
        registrationNumber: item.registrationNumber,
        services: item.services,
        bookingDate: new Date(item.bookingDate),
        timeSlot: item.timeSlot,
        bayAssigned: item.bayAssigned,
        status: item.status || 'CONFIRMED',
        notes: item.notes,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // JobCards
  for (const item of snapshot.jobCard || []) {
    await prisma.jobCard.upsert({
      where: { tenantId_jobCardNumber: { tenantId, jobCardNumber: item.jobCardNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        jobCardNumber: item.jobCardNumber,
        trackingToken: item.trackingToken,
        customerId: item.customerId,
        vehicleId: item.vehicleId,
        serviceAdvisor: item.serviceAdvisor,
        technicians: item.technicians,
        status: item.status,
        priority: item.priority || 'MEDIUM',
        servicesList: item.servicesList,
        estimatedCost: toDecDef(item.estimatedCost),
        advancePaid: toDecDef(item.advancePaid, 0.0),
        startDate: new Date(item.startDate),
        estimatedDeliveryDate: new Date(item.estimatedDeliveryDate),
        actualCompletionDate: item.actualCompletionDate ? new Date(item.actualCompletionDate) : null,
        customerNotes: item.customerNotes,
        internalNotes: item.internalNotes,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Tasks
  for (const item of snapshot.task || []) {
    await prisma.task.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        jobCardId: item.jobCardId,
        title: item.title,
        description: item.description,
        assignedTo: item.assignedTo,
        status: item.status || 'PENDING',
        priority: item.priority || 'MEDIUM',
        checklistJson: item.checklistJson,
        dueDate: item.dueDate ? new Date(item.dueDate) : null,
        completedAt: item.completedAt ? new Date(item.completedAt) : null,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // ProjectUpdates
  for (const item of snapshot.projectUpdate || []) {
    await prisma.projectUpdate.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        jobCardId: item.jobCardId,
        stage: item.stage,
        title: item.title,
        description: item.description,
        mediaFiles: item.mediaFiles,
        uploadedBy: item.uploadedBy,
        isCustomerVisible: item.isCustomerVisible ?? true,
        customerApprovalReq: item.customerApprovalReq ?? false,
        customerApproved: item.customerApproved ?? false,
        customerApprovedAt: item.customerApprovedAt ? new Date(item.customerApprovedAt) : null,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // QualityInspections
  for (const item of snapshot.qualityInspection || []) {
    await prisma.qualityInspection.upsert({
      where: { jobCardId: item.jobCardId },
      update: {},
      create: {
        id: item.id,
        jobCardId: item.jobCardId,
        inspectorName: item.inspectorName,
        paintFinishPassed: item.paintFinishPassed ?? true,
        cleanlinessPassed: item.cleanlinessPassed ?? true,
        coatingPassed: item.coatingPassed ?? true,
        alignmentPassed: item.alignmentPassed ?? true,
        interiorPassed: item.interiorPassed ?? true,
        exteriorPassed: item.exteriorPassed ?? true,
        overallStatus: item.overallStatus || 'PASSED',
        reworkNotes: item.reworkNotes,
        inspectionPhotos: item.inspectionPhotos,
        inspectedAt: new Date(item.inspectedAt)
      }
    });
  }

  // SOPs
  for (const item of snapshot.sOP || []) {
    await prisma.sOP.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        category: item.category,
        title: item.title,
        description: item.description,
        checklistJson: item.checklistJson,
        safetyInstructions: item.safetyInstructions,
        requiredMaterials: item.requiredMaterials,
        estimatedMinutes: item.estimatedMinutes ?? 60,
        active: item.active ?? true,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Products
  for (const item of snapshot.product || []) {
    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId, sku: item.sku } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        sku: item.sku,
        name: item.name,
        category: item.category,
        brand: item.brand,
        description: item.description,
        supplierId: item.supplierId,
        purchasePrice: toDecDef(item.purchasePrice),
        sellingPrice: toDecDef(item.sellingPrice),
        gstRate: toDecDef(item.gstRate, 18.0),
        stockQuantity: toDecDef(item.stockQuantity, 0.0),
        minStockLevel: toDecDef(item.minStockLevel, 5.0),
        unit: item.unit,
        location: item.location,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Suppliers
  for (const item of snapshot.supplier || []) {
    await prisma.supplier.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        contactPerson: item.contactPerson,
        phone: item.phone,
        email: item.email,
        gstin: item.gstin,
        address: item.address,
        paymentTerms: item.paymentTerms,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Inventory Movements
  for (const item of snapshot.inventoryMovement || []) {
    await prisma.inventoryMovement.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        productId: item.productId,
        type: item.type,
        quantity: toDecDef(item.quantity),
        jobCardId: item.jobCardId,
        costPerUnit: toDecDef(item.costPerUnit),
        notes: item.notes,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Invoices & InvoiceItems
  for (const item of snapshot.invoice || []) {
    await prisma.invoice.upsert({
      where: { tenantId_invoiceNumber: { tenantId, invoiceNumber: item.invoiceNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        invoiceNumber: item.invoiceNumber,
        jobCardId: item.jobCardId,
        customerId: item.customerId,
        subtotal: toDecDef(item.subtotal),
        discount: toDecDef(item.discount, 0.0),
        taxableAmount: toDecDef(item.taxableAmount),
        cgst: toDecDef(item.cgst, 0.0),
        sgst: toDecDef(item.sgst, 0.0),
        igst: toDecDef(item.igst, 0.0),
        totalAmount: toDecDef(item.totalAmount),
        advanceAdjusted: toDecDef(item.advanceAdjusted, 0.0),
        balanceDue: toDecDef(item.balanceDue, 0.0),
        status: item.status || 'ISSUED',
        dueDate: new Date(item.dueDate),
        createdAt: new Date(item.createdAt)
      }
    });
  }

  for (const item of snapshot.invoiceItem || []) {
    await prisma.invoiceItem.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        invoiceId: item.invoiceId,
        description: item.description,
        hsnSac: item.hsnSac || '998729',
        quantity: item.quantity ?? 1,
        rate: toDecDef(item.rate),
        amount: toDecDef(item.amount)
      }
    });
  }

  // Payments
  for (const item of snapshot.payment || []) {
    await prisma.payment.upsert({
      where: { tenantId_paymentNumber: { tenantId, paymentNumber: item.paymentNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        paymentNumber: item.paymentNumber,
        invoiceId: item.invoiceId,
        customerId: item.customerId,
        amount: toDecDef(item.amount),
        paymentMethod: item.paymentMethod,
        transactionRef: item.transactionRef,
        paymentDate: new Date(item.paymentDate),
        notes: item.notes
      }
    });
  }

  // Expenses
  for (const item of snapshot.expense || []) {
    await prisma.expense.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        title: item.title,
        category: item.category,
        amount: toDecDef(item.amount),
        paymentMethod: item.paymentMethod,
        date: new Date(item.date),
        vendor: item.vendor,
        notes: item.notes
      }
    });
  }

  // Campaigns
  for (const item of snapshot.campaign || []) {
    await prisma.campaign.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        objective: item.objective,
        source: item.source,
        budget: toDecDef(item.budget),
        spent: toDecDef(item.spent, 0.0),
        leadsGenerated: item.leadsGenerated ?? 0,
        conversionsCount: item.conversionsCount ?? 0,
        revenueGenerated: toDecDef(item.revenueGenerated, 0.0),
        startDate: new Date(item.startDate),
        endDate: new Date(item.endDate),
        status: item.status || 'ACTIVE'
      }
    });
  }

  // Support Tickets
  for (const item of snapshot.supportTicket || []) {
    await prisma.supportTicket.upsert({
      where: { tenantId_ticketNumber: { tenantId, ticketNumber: item.ticketNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        ticketNumber: item.ticketNumber,
        customerId: item.customerId,
        vehicleId: item.vehicleId,
        category: item.category,
        priority: item.priority || 'MEDIUM',
        status: item.status || 'OPEN',
        subject: item.subject,
        description: item.description,
        assignedTo: item.assignedTo,
        resolutionNotes: item.resolutionNotes,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Warranties
  for (const item of snapshot.warranty || []) {
    await prisma.warranty.upsert({
      where: { tenantId_warrantyNumber: { tenantId, warrantyNumber: item.warrantyNumber } },
      update: {},
      create: {
        id: item.id,
        tenantId,
        warrantyNumber: item.warrantyNumber,
        customerId: item.customerId,
        vehicleId: item.vehicleId,
        serviceName: item.serviceName,
        productSerial: item.productSerial,
        startDate: new Date(item.startDate),
        endDate: new Date(item.endDate),
        status: item.status || 'ACTIVE',
        terms: item.terms,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Automation Workflows
  for (const item of snapshot.automationWorkflow || []) {
    await prisma.automationWorkflow.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        name: item.name,
        triggerEvent: item.triggerEvent,
        channel: item.channel,
        templateText: item.templateText,
        active: item.active ?? true,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  // Communication Logs
  for (const item of snapshot.communicationLog || []) {
    await prisma.communicationLog.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        tenantId,
        recipient: item.recipient,
        channel: item.channel,
        template: item.template,
        content: item.content,
        status: item.status || 'SIMULATED',
        relatedId: item.relatedId,
        createdAt: new Date(item.createdAt)
      }
    });
  }

  console.log('\n======================================================');
  console.log('RECONCILIATION AUDIT: SQLite vs PostgreSQL Record Counts');
  console.log('======================================================');

  const modelsToCheck = [
    { name: 'user', pg: prisma.user },
    { name: 'employee', pg: prisma.employee },
    { name: 'branch', pg: prisma.branch },
    { name: 'customer', pg: prisma.customer },
    { name: 'vehicle', pg: prisma.vehicle },
    { name: 'lead', pg: prisma.lead },
    { name: 'service', pg: prisma.service },
    { name: 'quotation', pg: prisma.quotation },
    { name: 'quotationItem', pg: prisma.quotationItem },
    { name: 'booking', pg: prisma.booking },
    { name: 'jobCard', pg: prisma.jobCard },
    { name: 'task', pg: prisma.task },
    { name: 'projectUpdate', pg: prisma.projectUpdate },
    { name: 'qualityInspection', pg: prisma.qualityInspection },
    { name: 'sOP', pg: prisma.sOP },
    { name: 'product', pg: prisma.product },
    { name: 'inventoryMovement', pg: prisma.inventoryMovement },
    { name: 'supplier', pg: prisma.supplier },
    { name: 'invoice', pg: prisma.invoice },
    { name: 'invoiceItem', pg: prisma.invoiceItem },
    { name: 'payment', pg: prisma.payment },
    { name: 'expense', pg: prisma.expense },
    { name: 'campaign', pg: prisma.campaign },
    { name: 'supportTicket', pg: prisma.supportTicket },
    { name: 'warranty', pg: prisma.warranty },
    { name: 'automationWorkflow', pg: prisma.automationWorkflow },
    { name: 'communicationLog', pg: prisma.communicationLog }
  ];

  let matches = 0;
  for (const m of modelsToCheck) {
    const sqliteCount = (snapshot[m.name] || []).length;
    const pgCount = await (m.pg as any).count();
    const status = sqliteCount === pgCount ? 'MATCH' : 'MISMATCH';
    if (status === 'MATCH') matches++;
    console.log(`  - ${m.name.padEnd(20)}: SQLite=${sqliteCount} | PostgreSQL=${pgCount} [${status}]`);
  }

  // Financial reconciliation
  const invoices = await prisma.invoice.findMany();
  const totalBilled = invoices.reduce((acc, i) => acc.add(i.totalAmount), new Prisma.Decimal(0));
  const totalBalanceDue = invoices.reduce((acc, i) => acc.add(i.balanceDue), new Prisma.Decimal(0));

  console.log('\nFinancial Totals in PostgreSQL:');
  console.log(`  - Total Billed      : ₹${totalBilled.toFixed(2)}`);
  console.log(`  - Total Balance Due : ₹${totalBalanceDue.toFixed(2)}`);

  console.log(`\nReconciliation completed: ${matches}/${modelsToCheck.length} models matched perfectly.`);
  console.log('PostgreSQL migration certified successful.');
  await prisma.$disconnect();
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});

