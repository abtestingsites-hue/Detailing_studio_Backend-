import { prisma } from './prisma';
import { Prisma } from '@prisma/client';

export async function ensureDefaultPlansAndSubscriptions() {
  // 1. Ensure default plans
  const defaultPlans = [
    {
      name: 'Starter',
      code: 'STARTER',
      description: 'Essential CRM, workshop floor, and GST invoicing for independent detailing studios.',
      priceMonthly: new Prisma.Decimal('2999.00'),
      priceYearly: new Prisma.Decimal('29990.00'),
      currency: 'INR',
      maxBranches: 1,
      maxTechnicians: 5,
      maxStorageGb: 10,
      aiQueriesPerMonth: 50,
      features: JSON.stringify([
        'crm_basic',
        'workshop_flow',
        'quotations',
        'basic_invoicing',
        'customer_records'
      ]),
      active: true
    },
    {
      name: 'Professional',
      code: 'PRO',
      description: 'Advanced inventory, multi-branch, marketing automation, and customer live portal for growing studios.',
      priceMonthly: new Prisma.Decimal('7999.00'),
      priceYearly: new Prisma.Decimal('79990.00'),
      currency: 'INR',
      maxBranches: 3,
      maxTechnicians: 15,
      maxStorageGb: 50,
      aiQueriesPerMonth: 250,
      features: JSON.stringify([
        'crm_basic',
        'workshop_flow',
        'quotations',
        'basic_invoicing',
        'customer_records',
        'inventory_advanced',
        'purchase_orders',
        'customer_portal',
        'marketing_automation',
        'analytics_advanced'
      ]),
      active: true
    },
    {
      name: 'Enterprise',
      code: 'ENTERPRISE',
      description: 'Unlimited capacity, AI Studio Copilot, custom integrations, multi-branch hierarchy, and priority support.',
      priceMonthly: new Prisma.Decimal('19999.00'),
      priceYearly: new Prisma.Decimal('199990.00'),
      currency: 'INR',
      maxBranches: 10,
      maxTechnicians: 50,
      maxStorageGb: 250,
      aiQueriesPerMonth: 1000,
      features: JSON.stringify([
        'crm_basic',
        'workshop_flow',
        'quotations',
        'basic_invoicing',
        'customer_records',
        'inventory_advanced',
        'purchase_orders',
        'customer_portal',
        'marketing_automation',
        'analytics_advanced',
        'ai_copilot',
        'custom_integrations',
        'extended_audit'
      ]),
      active: true
    }
  ];

  for (const plan of defaultPlans) {
    const existing = await prisma.subscriptionPlan.findUnique({
      where: { code: plan.code }
    });

    if (!existing) {
      await prisma.subscriptionPlan.create({ data: plan });
    } else {
      await prisma.subscriptionPlan.update({
        where: { code: plan.code },
        data: {
          name: plan.name,
          description: plan.description,
          priceMonthly: plan.priceMonthly,
          priceYearly: plan.priceYearly,
          currency: plan.currency,
          maxBranches: plan.maxBranches,
          maxTechnicians: plan.maxTechnicians,
          maxStorageGb: plan.maxStorageGb,
          aiQueriesPerMonth: plan.aiQueriesPerMonth,
          features: plan.features,
          active: true
        }
      });
    }
  }

  // 2. Ensure default tenant has an active Enterprise subscription
  const defaultTenant = await prisma.tenant.findUnique({
    where: { slug: 'elite-detailing' }
  });

  if (defaultTenant) {
    const enterprisePlan = await prisma.subscriptionPlan.findUnique({
      where: { code: 'ENTERPRISE' }
    });

    if (enterprisePlan) {
      const existingSub = await prisma.subscription.findUnique({
        where: { tenantId: defaultTenant.id }
      });

      const periodEnd = new Date();
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);

      if (!existingSub) {
        await prisma.subscription.create({
          data: {
            tenantId: defaultTenant.id,
            planId: enterprisePlan.id,
            status: 'ACTIVE',
            billingCycle: 'YEARLY',
            currentPeriodEnd: periodEnd,
            trialEndsAt: null,
            paymentGateway: 'MANUAL'
          }
        });
      } else {
        await prisma.subscription.update({
          where: { tenantId: defaultTenant.id },
          data: {
            planId: enterprisePlan.id,
            status: 'ACTIVE'
          }
        });
      }
    }
  }
}

if (require.main === module) {
  ensureDefaultPlansAndSubscriptions()
    .then(() => {
      console.log('Default plans & subscription seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Error seeding subscriptions:', err);
      process.exit(1);
    });
}

