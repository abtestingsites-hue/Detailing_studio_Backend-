import { prisma } from '../prisma';

async function auditDatabase() {
  console.log('=== AUTOSTUDIO 360 DATABASE CRM AUDIT ===');
  
  // 1. Total leads
  const totalLeads = await prisma.lead.count();
  console.log('1. Total lead records:', totalLeads);

  // 2. Active lead records (status not WON / LOST)
  const activeLeads = await prisma.lead.count({
    where: {
      status: { notIn: ['WON', 'LOST', 'WON_BOOKED'] }
    }
  });
  console.log('2. Active lead records (open pipeline):', activeLeads);

  // 3. Tenant-wise lead counts
  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true, slug: true } });
  console.log('3. Tenant-wise lead counts:');
  for (const t of tenants) {
    const count = await prisma.lead.count({ where: { tenantId: t.id } });
    console.log(`   - ${t.name} (${t.slug}, ID: ${t.id}): ${count} leads`);
  }

  // Check invalid tenant relationships
  const validTenantIds = tenants.map(t => t.id);
  const invalidTenantLeads = await prisma.lead.count({
    where: { tenantId: { notIn: validTenantIds } }
  });
  console.log('   - Leads with invalid tenant IDs:', invalidTenantLeads);

  // 4. Branch-wise lead counts
  const branches = await prisma.branch.findMany({ select: { id: true, name: true, tenantId: true } });
  console.log('4. Branch-wise breakdown:');
  for (const b of branches) {
    console.log(`   - Branch: ${b.name} (ID: ${b.id})`);
  }

  // 5. Lead counts by pipeline stage / status
  const stageCounts = await prisma.lead.groupBy({
    by: ['status'],
    _count: { id: true },
    orderBy: { _count: { id: 'desc' } }
  });
  console.log('5. Lead counts by pipeline stage (DB status field):');
  stageCounts.forEach(s => {
    console.log(`   - ${s.status}: ${s._count.id}`);
  });

  // 6. Null or invalid stages
  const emptyStages = await prisma.lead.count({
    where: {
      status: ''
    }
  });
  console.log('6. Records with empty string status:', emptyStages);

  // 7. Missing customer relationships
  const missingCustomer = await prisma.lead.count({
    where: { customerId: null }
  });
  const linkedCustomer = await prisma.lead.count({
    where: { customerId: { not: null } }
  });
  console.log('7. Customer relationships:');
  console.log(`   - Leads linked to customer: ${linkedCustomer}`);
  console.log(`   - Leads with customerId NULL: ${missingCustomer}`);

  // Check if missing customers have existing customer matching by phone
  let linkableByPhone = 0;
  const unlinkedLeads = await prisma.lead.findMany({
    where: { customerId: null },
    select: { id: true, phone: true, tenantId: true }
  });
  for (const l of unlinkedLeads) {
    const cust = await prisma.customer.findUnique({
      where: { tenantId_phone: { tenantId: l.tenantId, phone: l.phone.trim() } }
    });
    if (cust) linkableByPhone++;
  }
  console.log(`   - Unlinked leads that can be automatically linked to existing customers by phone: ${linkableByPhone}`);

  console.log('=== AUDIT COMPLETE ===');
}

auditDatabase().catch(console.error).finally(() => prisma.$disconnect());
