import { prisma } from '../prisma';

export interface PermissionDef {
  slug: string;
  module: string;
  action: 'VIEW' | 'CREATE' | 'EDIT' | 'DELETE' | 'APPROVE' | 'EXPORT' | 'MANAGE' | 'CONFIGURE';
  description: string;
}

export const PERMISSION_CATALOG: PermissionDef[] = [
  // Dashboard
  { slug: 'dashboard.view', module: 'dashboard', action: 'VIEW', description: 'Access main dashboard workspace' },
  { slug: 'dashboard.finance.view', module: 'dashboard', action: 'VIEW', description: 'View financial KPIs and revenue trends' },
  { slug: 'dashboard.hr.view', module: 'dashboard', action: 'VIEW', description: 'View HR workforce and payroll widgets' },
  { slug: 'dashboard.service.view', module: 'dashboard', action: 'VIEW', description: 'View service bay and job card widgets' },
  { slug: 'dashboard.inventory.view', module: 'dashboard', action: 'VIEW', description: 'View stock and inventory alerts widgets' },
  { slug: 'dashboard.pos.view', module: 'dashboard', action: 'VIEW', description: 'View POS quotation and sales widgets' },
  { slug: 'dashboard.admin.view', module: 'dashboard', action: 'VIEW', description: 'View studio-wide executive overview' },

  // Service Management (Workshop)
  { slug: 'workshop.jobs.view', module: 'workshop', action: 'VIEW', description: 'View workshop job cards and bay status' },
  { slug: 'workshop.jobs.create', module: 'workshop', action: 'CREATE', description: 'Create new workshop job cards' },
  { slug: 'workshop.jobs.edit', module: 'workshop', action: 'EDIT', description: 'Update job card stages and checklists' },
  { slug: 'workshop.jobs.assign', module: 'workshop', action: 'MANAGE', description: 'Assign technicians to job cards' },
  { slug: 'workshop.jobs.approve', module: 'workshop', action: 'APPROVE', description: 'Approve QC and delivery readiness' },
  { slug: 'workshop.jobs.delete', module: 'workshop', action: 'DELETE', description: 'Delete or cancel job cards' },

  // Service Catalogue
  { slug: 'services.view', module: 'services', action: 'VIEW', description: 'View detailing service catalogue' },
  { slug: 'services.create', module: 'services', action: 'CREATE', description: 'Add new services to catalogue' },
  { slug: 'services.edit', module: 'services', action: 'EDIT', description: 'Edit service pricing and details' },
  { slug: 'services.delete', module: 'services', action: 'DELETE', description: 'Remove services from catalogue' },

  // Product Management
  { slug: 'products.view', module: 'products', action: 'VIEW', description: 'View product master catalogue' },
  { slug: 'products.create', module: 'products', action: 'CREATE', description: 'Create new products and upload images' },
  { slug: 'products.edit', module: 'products', action: 'EDIT', description: 'Edit product details, prices, and images' },
  { slug: 'products.delete', module: 'products', action: 'DELETE', description: 'Discontinue or delete products' },
  { slug: 'products.cost.view', module: 'products', action: 'VIEW', description: 'View confidential purchase cost and margins' },

  // POS Product Billing
  { slug: 'pos.view', module: 'pos', action: 'VIEW', description: 'Access POS quotation-first billing terminal' },
  { slug: 'pos.create', module: 'pos', action: 'CREATE', description: 'Create POS quotations for products & services' },
  { slug: 'pos.convert_invoice', module: 'pos', action: 'APPROVE', description: 'Convert approved POS quotations to invoices' },
  { slug: 'pos.payment.record', module: 'pos', action: 'MANAGE', description: 'Collect POS invoice payments' },

  // Quotations & Estimates
  { slug: 'quotations.view', module: 'quotations', action: 'VIEW', description: 'View quotations and estimates' },
  { slug: 'quotations.create', module: 'quotations', action: 'CREATE', description: 'Create and share quotations' },
  { slug: 'quotations.edit', module: 'quotations', action: 'EDIT', description: 'Edit draft or pending quotations' },
  { slug: 'quotations.approve', module: 'quotations', action: 'APPROVE', description: 'Mark quotations approved or override approval' },
  { slug: 'quotations.delete', module: 'quotations', action: 'DELETE', description: 'Cancel or delete quotations' },

  // Inventory
  { slug: 'inventory.view', module: 'inventory', action: 'VIEW', description: 'View warehouse stock and movements' },
  { slug: 'inventory.adjust', module: 'inventory', action: 'EDIT', description: 'Perform authorized stock adjustments' },
  { slug: 'inventory.batches.manage', module: 'inventory', action: 'MANAGE', description: 'Manage batches and expiry dates' },
  { slug: 'inventory.valuation.view', module: 'inventory', action: 'VIEW', description: 'View stock valuation and dead stock reports' },
  { slug: 'inventory.export', module: 'inventory', action: 'EXPORT', description: 'Export inventory reports' },

  // Billing & Payments
  { slug: 'billing.invoices.view', module: 'billing', action: 'VIEW', description: 'View tax invoices and payment history' },
  { slug: 'billing.invoices.create', module: 'billing', action: 'CREATE', description: 'Create tax invoices' },
  { slug: 'billing.invoices.edit', module: 'billing', action: 'EDIT', description: 'Edit draft invoices' },
  { slug: 'billing.payments.record', module: 'billing', action: 'MANAGE', description: 'Record customer payments' },
  { slug: 'billing.refunds.approve', module: 'billing', action: 'APPROVE', description: 'Approve customer refunds' },
  { slug: 'billing.invoices.cancel', module: 'billing', action: 'DELETE', description: 'Cancel finalized invoices' },
  { slug: 'billing.export', module: 'billing', action: 'EXPORT', description: 'Export billing and GST reports' },

  // Finance & Accounting
  { slug: 'finance.view', module: 'finance', action: 'VIEW', description: 'View accounts, expenses, and financial ledger' },
  { slug: 'finance.expenses.manage', module: 'finance', action: 'MANAGE', description: 'Record and manage studio expenses' },
  { slug: 'finance.adjustments.approve', module: 'finance', action: 'APPROVE', description: 'Create and approve accounting adjustments' },
  { slug: 'finance.gst.configure', module: 'finance', action: 'CONFIGURE', description: 'Configure GST and tax settings' },

  // Vendors & Purchases
  { slug: 'vendors.view', module: 'vendors', action: 'VIEW', description: 'View suppliers and purchase orders' },
  { slug: 'vendors.create', module: 'vendors', action: 'CREATE', description: 'Create suppliers and purchase orders' },
  { slug: 'vendors.edit', module: 'vendors', action: 'EDIT', description: 'Update vendor records and bills' },
  { slug: 'vendors.grn.create', module: 'vendors', action: 'MANAGE', description: 'Record Goods Receipts (GRN)' },
  { slug: 'vendors.payments.manage', module: 'vendors', action: 'APPROVE', description: 'Record vendor payments' },

  // Reports & Analytics
  { slug: 'reports.dashboard.read', module: 'reports', action: 'VIEW', description: 'Read dashboard analytics' },
  { slug: 'reports.financial.view', module: 'reports', action: 'VIEW', description: 'View financial and P&L reports' },
  { slug: 'reports.hr.view', module: 'reports', action: 'VIEW', description: 'View HR and attendance reports' },
  { slug: 'reports.inventory.view', module: 'reports', action: 'VIEW', description: 'View inventory reports' },
  { slug: 'reports.sales.view', module: 'reports', action: 'VIEW', description: 'View sales and quotation conversion reports' },
  { slug: 'reports.export', module: 'reports', action: 'EXPORT', description: 'Export analytical reports' },

  // Customers & Vehicles
  { slug: 'customers.view', module: 'customers', action: 'VIEW', description: 'View customer profiles and vehicles' },
  { slug: 'customers.create', module: 'customers', action: 'CREATE', description: 'Register new customers and vehicles' },
  { slug: 'customers.edit', module: 'customers', action: 'EDIT', description: 'Edit customer and vehicle records' },
  { slug: 'customers.delete', module: 'customers', action: 'DELETE', description: 'Delete customer records' },

  // CRM & Leads
  { slug: 'crm.leads.view', module: 'crm', action: 'VIEW', description: 'View CRM leads pipeline' },
  { slug: 'crm.leads.create', module: 'crm', action: 'CREATE', description: 'Create new leads' },
  { slug: 'crm.leads.edit', module: 'crm', action: 'EDIT', description: 'Update lead stages and follow-ups' },
  { slug: 'crm.marketing.manage', module: 'crm', action: 'MANAGE', description: 'Manage marketing campaigns & automations' },

  // Customer Live Portal
  { slug: 'portal.view', module: 'portal', action: 'VIEW', description: 'View customer live portal links' },
  { slug: 'portal.manage', module: 'portal', action: 'MANAGE', description: 'Manage customer portal updates' },

  // AI Copilot
  { slug: 'ai.copilot.view', module: 'ai', action: 'VIEW', description: 'Access AI Studio Copilot' },

  // Employees & HR / Payroll
  { slug: 'employees.view', module: 'employees', action: 'VIEW', description: 'View employee directory' },
  { slug: 'employees.create', module: 'employees', action: 'CREATE', description: 'Create employee profiles' },
  { slug: 'employees.edit', module: 'employees', action: 'EDIT', description: 'Update employee details' },
  { slug: 'employees.delete', module: 'employees', action: 'DELETE', description: 'Deactivate or remove employees' },
  { slug: 'hrms.attendance.view', module: 'hrms', action: 'VIEW', description: 'View attendance logs' },
  { slug: 'hrms.attendance.manage', module: 'hrms', action: 'MANAGE', description: 'Mark and manage attendance' },
  { slug: 'hrms.leave.approve', module: 'hrms', action: 'APPROVE', description: 'Approve or reject leave requests' },
  { slug: 'hrms.salary.view', module: 'hrms', action: 'VIEW', description: 'View employee salary structures and slips' },
  { slug: 'hrms.payroll.process', module: 'hrms', action: 'APPROVE', description: 'Run payroll and generate salary slips' },

  // User & Access Management
  { slug: 'access.users.view', module: 'access_control', action: 'VIEW', description: 'View user accounts and access matrix' },
  { slug: 'access.users.create', module: 'access_control', action: 'CREATE', description: 'Create employee login accounts & send invites' },
  { slug: 'access.users.edit', module: 'access_control', action: 'EDIT', description: 'Edit user profiles, roles, and branch access' },
  { slug: 'access.users.suspend', module: 'access_control', action: 'MANAGE', description: 'Suspend, reactivate, and revoke user sessions' },
  { slug: 'access.roles.manage', module: 'access_control', action: 'CONFIGURE', description: 'Create and edit custom roles & templates' },
  { slug: 'access.permissions.assign', module: 'access_control', action: 'MANAGE', description: 'Assign granular permissions within delegated scope' },
  { slug: 'access.audit.view', module: 'access_control', action: 'VIEW', description: 'View security & access control audit logs' },

  // Settings & Branches
  { slug: 'settings.view', module: 'settings', action: 'VIEW', description: 'View studio settings' },
  { slug: 'settings.configure', module: 'settings', action: 'CONFIGURE', description: 'Modify studio settings and tax configuration' },
  { slug: 'settings.branches.manage', module: 'settings', action: 'MANAGE', description: 'Create and manage studio branches' },

  // Subscription & Platform
  { slug: 'subscription.view', module: 'subscription', action: 'VIEW', description: 'View SaaS subscription plan & billing' },
  { slug: 'subscription.manage', module: 'subscription', action: 'MANAGE', description: 'Upgrade or manage SaaS subscription' },
  { slug: 'platform.tenants.manage', module: 'platform', action: 'MANAGE', description: 'Manage all platform tenants and studio admins' },
  { slug: 'platform.templates.manage', module: 'platform', action: 'CONFIGURE', description: 'Configure global role templates & security policies' },
  { slug: 'platform.analytics.view', module: 'platform', action: 'VIEW', description: 'View global cross-tenant analytics' },
];

export interface RoleTemplateDef {
  name: string;
  description: string;
  hierarchyLevel: number;
  department: string;
  isSystem: boolean;
  isTemplate: boolean;
  permissions: string[];
}

const ALL_SLUGS = PERMISSION_CATALOG.map((p) => p.slug);
const STUDIO_ADMIN_SLUGS = ALL_SLUGS.filter((s) => !s.startsWith('platform.'));

export const ROLE_TEMPLATES: RoleTemplateDef[] = [
  {
    name: 'PLATFORM_SUPER_ADMIN',
    description: 'Level 1 — Global Platform Authority across all studios and security policies',
    hierarchyLevel: 1,
    department: 'PLATFORM',
    isSystem: true,
    isTemplate: true,
    permissions: ALL_SLUGS,
  },
  {
    name: 'STUDIO_ADMIN',
    description: 'Level 2 — Studio Owner / Business Admin within Super Admin delegated scope',
    hierarchyLevel: 2,
    department: 'ADMIN',
    isSystem: true,
    isTemplate: true,
    permissions: STUDIO_ADMIN_SLUGS,
  },
  {
    name: 'ACCOUNTANT',
    description: 'Level 3 — Finance, Billing, GST, Inventory Valuation & Vendor Payables',
    hierarchyLevel: 3,
    department: 'FINANCE',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.finance.view', 'reports.dashboard.read',
      'billing.invoices.view', 'billing.invoices.create', 'billing.invoices.edit',
      'billing.payments.record', 'billing.export',
      'finance.view', 'finance.expenses.manage', 'finance.adjustments.approve',
      'inventory.view', 'inventory.valuation.view',
      'vendors.view', 'vendors.payments.manage',
      'quotations.view', 'pos.view', 'pos.payment.record',
      'reports.financial.view', 'reports.export',
      'customers.view',
    ],
  },
  {
    name: 'HR_MANAGER',
    description: 'Level 3 — Employee Management, Attendance, Leave, Payroll & Salary Administration',
    hierarchyLevel: 3,
    department: 'HR',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.hr.view', 'reports.dashboard.read',
      'employees.view', 'employees.create', 'employees.edit', 'employees.delete',
      'hrms.attendance.view', 'hrms.attendance.manage', 'hrms.leave.approve',
      'hrms.salary.view', 'hrms.payroll.process',
      'reports.hr.view', 'reports.export',
    ],
  },
  {
    name: 'SERVICE_MANAGER',
    description: 'Level 3 — Workshop Bays, Job Cards, Service Catalogue & Technician Assignment',
    hierarchyLevel: 3,
    department: 'SERVICE',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.service.view', 'reports.dashboard.read',
      'workshop.jobs.view', 'workshop.jobs.create', 'workshop.jobs.edit',
      'workshop.jobs.assign', 'workshop.jobs.approve',
      'services.view', 'services.create', 'services.edit',
      'customers.view', 'customers.create', 'customers.edit',
      'quotations.view', 'quotations.create',
      'portal.view', 'portal.manage',
    ],
  },
  {
    name: 'POS_OPERATOR',
    description: 'Level 4 — POS Quotation-First Billing, Product & Service Selection',
    hierarchyLevel: 4,
    department: 'POS',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.pos.view', 'reports.dashboard.read',
      'pos.view', 'pos.create',
      'quotations.view', 'quotations.create', 'quotations.edit',
      'products.view', 'services.view',
      'customers.view', 'customers.create',
      'reports.sales.view',
    ],
  },
  {
    name: 'INVENTORY_MANAGER',
    description: 'Level 3 — Warehouse Stock, Product Master, Batches, Alerts & Purchase Receiving',
    hierarchyLevel: 3,
    department: 'INVENTORY',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.inventory.view', 'reports.dashboard.read',
      'inventory.view', 'inventory.adjust', 'inventory.batches.manage',
      'inventory.valuation.view', 'inventory.export',
      'products.view', 'products.create', 'products.edit',
      'vendors.view', 'vendors.grn.create',
      'reports.inventory.view', 'reports.export',
    ],
  },
  {
    name: 'PURCHASE_MANAGER',
    description: 'Level 3 — Suppliers, Purchase Orders, GRN, Purchase Bills & Vendor Reports',
    hierarchyLevel: 3,
    department: 'PURCHASE',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.inventory.view', 'reports.dashboard.read',
      'vendors.view', 'vendors.create', 'vendors.edit', 'vendors.grn.create', 'vendors.payments.manage',
      'inventory.view', 'products.view', 'products.cost.view',
      'reports.inventory.view',
    ],
  },
  {
    name: 'RECEPTIONIST',
    description: 'Level 4 — Front Desk, Customers & Vehicles, CRM Leads & Job Card Intake',
    hierarchyLevel: 4,
    department: 'RECEPTION',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'dashboard.view', 'dashboard.service.view', 'reports.dashboard.read',
      'customers.view', 'customers.create', 'customers.edit',
      'crm.leads.view', 'crm.leads.create', 'crm.leads.edit',
      'workshop.jobs.view', 'workshop.jobs.create',
      'quotations.view', 'services.view',
    ],
  },
  {
    name: 'TECHNICIAN',
    description: 'Level 4 — Assigned Workshop Job Cards & Quality Checklists',
    hierarchyLevel: 4,
    department: 'SERVICE',
    isSystem: true,
    isTemplate: true,
    permissions: [
      'workshop.jobs.view', 'workshop.jobs.edit',
    ],
  },
];

let seededTenants = new Set<string>();

/**
 * Idempotently seeds the full Permission Matrix, Department Role Templates,
 * and safely migrates existing users without granting Super Admin to studio staff.
 */
export async function ensureRbacSeeded(tenantId: string): Promise<void> {
  if (seededTenants.has(tenantId)) return;

  // 1. Upsert all Permissions
  const permMap = new Map<string, string>();
  for (const p of PERMISSION_CATALOG) {
    const rec = await prisma.permission.upsert({
      where: { slug: p.slug },
      update: { module: p.module, action: p.action, description: p.description },
      create: { slug: p.slug, module: p.module, action: p.action, description: p.description },
    });
    permMap.set(p.slug, rec.id);
  }

  // 2. Upsert Role Templates for this tenant
  const roleMap = new Map<string, string>();
  for (const tpl of ROLE_TEMPLATES) {
    const role = await prisma.role.upsert({
      where: { tenantId_name: { tenantId, name: tpl.name } },
      update: {
        description: tpl.description,
        hierarchyLevel: tpl.hierarchyLevel,
        department: tpl.department,
        isTemplate: tpl.isTemplate,
      },
      create: {
        tenantId,
        name: tpl.name,
        description: tpl.description,
        hierarchyLevel: tpl.hierarchyLevel,
        department: tpl.department,
        isSystem: tpl.isSystem,
        isTemplate: tpl.isTemplate,
      },
    });
    roleMap.set(tpl.name, role.id);

    // Sync template permissions idempotently so newly added permissions are available to system templates
    const rpData = tpl.permissions
      .map((slug) => permMap.get(slug))
      .filter((pid): pid is string => Boolean(pid))
      .map((permissionId) => ({ roleId: role.id, permissionId }));
    if (rpData.length > 0) {
      await prisma.rolePermission.createMany({ data: rpData, skipDuplicates: true });
    }
  }

  // Ensure legacy OWNER / ADMIN roles also have Studio Admin delegated permissions
  const legacyAdminRoles = await prisma.role.findMany({
    where: { tenantId, name: { in: ['OWNER', 'ADMIN'] } },
  });
  for (const lar of legacyAdminRoles) {
    await prisma.role.update({
      where: { id: lar.id },
      data: { hierarchyLevel: 2, department: 'ADMIN' },
    });
    const rpData = STUDIO_ADMIN_SLUGS
      .map((slug) => permMap.get(slug))
      .filter((pid): pid is string => Boolean(pid))
      .map((permissionId) => ({ roleId: lar.id, permissionId }));
    if (rpData.length > 0) {
      await prisma.rolePermission.createMany({ data: rpData, skipDuplicates: true });
    }
  }

  // 3. Safely migrate existing users who don't yet have UserRole links
  const users = await prisma.user.findMany({
    where: { tenantId },
    include: { userRoles: true },
  });

  for (const u of users) {
    if (u.userRoles.length === 0) {
      let targetRoleName = 'RECEPTIONIST';
      let targetLevel = 4;

      if (u.role === 'PLATFORM_SUPER_ADMIN' || u.role === 'SUPER_ADMIN') {
        targetRoleName = 'PLATFORM_SUPER_ADMIN';
        targetLevel = 1;
      } else if (u.role === 'OWNER' || u.role === 'ADMIN' || u.role === 'STUDIO_ADMIN') {
        targetRoleName = 'STUDIO_ADMIN';
        targetLevel = 2;
      } else if (roleMap.has(u.role)) {
        targetRoleName = u.role;
        targetLevel = ROLE_TEMPLATES.find((t) => t.name === u.role)?.hierarchyLevel || 4;
      } else if (u.role === 'ADVISOR' || u.role === 'SERVICE_ADVISOR') {
        targetRoleName = 'RECEPTIONIST';
        targetLevel = 4;
      }

      const roleId = roleMap.get(targetRoleName);
      if (roleId) {
        await prisma.userRole.createMany({
          data: [{ userId: u.id, roleId }],
          skipDuplicates: true,
        });
        await prisma.user.update({
          where: { id: u.id },
          data: { hierarchyLevel: targetLevel },
        });
      }
    }
  }

  seededTenants.add(tenantId);
}
