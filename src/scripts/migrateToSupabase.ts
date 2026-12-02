import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const localUrl =
  process.env.LOCAL_DATABASE_URL ||
  'postgresql://postgres:postgres@127.0.0.1:5433/autostudio_saas?schema=public';
const supabaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!supabaseUrl) {
  throw new Error('Set DIRECT_URL or DATABASE_URL in environment/.env to target Supabase.');
}

const localPrisma = new PrismaClient({
  datasources: {
    db: { url: localUrl }
  }
});

const supabasePrisma = new PrismaClient({
  datasources: {
    db: { url: supabaseUrl }
  }
});

async function migrateTable<T>(
  name: string,
  fetchFn: () => Promise<T[]>,
  insertFn: (items: T[]) => Promise<any>
) {
  try {
    const items = await fetchFn();
    console.log(`[${name}] Found ${items.length} records in local database.`);
    if (items.length === 0) return;

    const chunkSize = 25;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      await insertFn(chunk);
    }
    console.log(`[${name}] Successfully migrated ${items.length} records to Supabase.`);
  } catch (err: any) {
    console.error(`[${name}] Error migrating:`, err.message);
  }
}

async function main() {
  console.log('=== AUTOSTUDIO 360: MIGRATING TO SUPABASE ===\n');

  // 1. Subscription Plans
  await migrateTable('SubscriptionPlan', () => localPrisma.subscriptionPlan.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.subscriptionPlan.upsert({
        where: { code: item.code },
        create: item,
        update: item,
      });
    }
  });

  // 2. Tenants
  await migrateTable('Tenant', () => localPrisma.tenant.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.tenant.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 3. TenantSettings & Domains
  await migrateTable('TenantSettings', () => localPrisma.tenantSettings.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.tenantSettings.upsert({
        where: { tenantId: item.tenantId },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('TenantDomain', () => localPrisma.tenantDomain.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.tenantDomain.upsert({
        where: { domain: item.domain },
        create: item,
        update: item,
      });
    }
  });

  // 4. Subscriptions
  await migrateTable('Subscription', () => localPrisma.subscription.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.subscription.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('SubscriptionEvent', () => localPrisma.subscriptionEvent.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.subscriptionEvent.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('SubscriptionInvoice', () => localPrisma.subscriptionInvoice.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.subscriptionInvoice.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('FeatureEntitlement', () => localPrisma.featureEntitlement.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.featureEntitlement.upsert({
        where: { tenantId_featureKey: { tenantId: item.tenantId, featureKey: item.featureKey } },
        create: item,
        update: item,
      });
    }
  });

  // 5. Roles & Permissions
  await migrateTable('Permission', () => localPrisma.permission.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.permission.upsert({
        where: { slug: item.slug },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Role', () => localPrisma.role.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.role.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('RolePermission', () => localPrisma.rolePermission.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: item.roleId, permissionId: item.permissionId } },
        create: item,
        update: item,
      });
    }
  });

  // 6. Users & Roles
  await migrateTable('User', () => localPrisma.user.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.user.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('UserRole', () => localPrisma.userRole.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.userRole.upsert({
        where: { userId_roleId: { userId: item.userId, roleId: item.roleId } },
        create: item,
        update: item,
      });
    }
  });

  // 7. Branches & Access
  await migrateTable('Branch', () => localPrisma.branch.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.branch.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('UserBranchAccess', () => localPrisma.userBranchAccess.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.userBranchAccess.upsert({
        where: { userId_branchId: { userId: item.userId, branchId: item.branchId } },
        create: item,
        update: item,
      });
    }
  });

  // 8. Customers & Vehicles
  await migrateTable('Customer', () => localPrisma.customer.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.customer.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Vehicle', () => localPrisma.vehicle.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.vehicle.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 9. Services
  await migrateTable('Service', () => localPrisma.service.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.service.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 10. Leads & Enquiries
  await migrateTable('Lead', () => localPrisma.lead.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.lead.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('LeadActivity', () => localPrisma.leadActivity.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.leadActivity.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 11. Employees & Attendance
  await migrateTable('Employee', () => localPrisma.employee.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.employee.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Attendance', () => localPrisma.attendance.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.attendance.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 12. Suppliers & Products
  await migrateTable('Supplier', () => localPrisma.supplier.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.supplier.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Product', () => localPrisma.product.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.product.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 13. Job Cards
  await migrateTable('JobCard', () => localPrisma.jobCard.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.jobCard.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('JobCardServiceItem', () => localPrisma.jobCardServiceItem.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.jobCardServiceItem.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('ProjectUpdate', () => localPrisma.projectUpdate.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.projectUpdate.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('VehiclePanelProgress', () => localPrisma.vehiclePanelProgress.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.vehiclePanelProgress.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('QualityInspection', () => localPrisma.qualityInspection.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.qualityInspection.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Task', () => localPrisma.task.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.task.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 14. Invoices & Payments
  await migrateTable('Invoice', () => localPrisma.invoice.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.invoice.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('InvoiceItem', () => localPrisma.invoiceItem.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.invoiceItem.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Payment', () => localPrisma.payment.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.payment.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 15. Bookings & Quotations
  await migrateTable('Booking', () => localPrisma.booking.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.booking.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Quotation', () => localPrisma.quotation.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.quotation.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('QuotationItem', () => localPrisma.quotationItem.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.quotationItem.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  // 16. Expenses, Campaigns, Support, Warranties, SOPs, Adjustments
  await migrateTable('Expense', () => localPrisma.expense.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.expense.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Campaign', () => localPrisma.campaign.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.campaign.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('SupportTicket', () => localPrisma.supportTicket.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.supportTicket.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('Warranty', () => localPrisma.warranty.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.warranty.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('SOP', () => localPrisma.sOP.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.sOP.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  await migrateTable('AccountingAdjustment', () => localPrisma.accountingAdjustment.findMany(), async (items) => {
    for (const item of items) {
      await supabasePrisma.accountingAdjustment.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  console.log('\n======================================================');
  console.log('AUTOSTUDIO 360: SUPABASE MIGRATION COMPLETED SUCCESSFULLY!');
  console.log('======================================================');
}

main()
  .catch(console.error)
  .finally(async () => {
    await localPrisma.$disconnect();
    await supabasePrisma.$disconnect();
  });
