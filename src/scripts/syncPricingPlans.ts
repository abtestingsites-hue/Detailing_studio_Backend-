import { prisma } from '../prisma';
import { FOUR_TIER_PLANS } from '../config/pricingPlans';
import { Prisma } from '@prisma/client';

export async function syncPricingCatalog() {
  console.log('--- Syncing Four-Tier Commercial Pricing Architecture ---');

  // 1. STARTER
  const starterDef = FOUR_TIER_PLANS.STARTER;
  await prisma.subscriptionPlan.upsert({
    where: { code: 'STARTER' },
    update: {
      name: starterDef.name,
      description: starterDef.description,
      priceMonthly: new Prisma.Decimal(starterDef.priceMonthly),
      priceYearly: new Prisma.Decimal(starterDef.priceYearly),
      currency: starterDef.currency,
      maxBranches: starterDef.limits.maxBranches,
      maxTechnicians: starterDef.limits.maxTechnicians,
      maxStorageGb: starterDef.limits.maxStorageGb,
      aiQueriesPerMonth: starterDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(starterDef.features),
      badge: starterDef.badge,
      tierOrder: starterDef.tierOrder,
      isCustom: starterDef.isCustom,
      isPublic: starterDef.isPublic,
      active: true,
      annualDiscountPercent: starterDef.annualDiscountPercent,
    },
    create: {
      code: 'STARTER',
      name: starterDef.name,
      description: starterDef.description,
      priceMonthly: new Prisma.Decimal(starterDef.priceMonthly),
      priceYearly: new Prisma.Decimal(starterDef.priceYearly),
      currency: starterDef.currency,
      maxBranches: starterDef.limits.maxBranches,
      maxTechnicians: starterDef.limits.maxTechnicians,
      maxStorageGb: starterDef.limits.maxStorageGb,
      aiQueriesPerMonth: starterDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(starterDef.features),
      badge: starterDef.badge,
      tierOrder: starterDef.tierOrder,
      isCustom: starterDef.isCustom,
      isPublic: starterDef.isPublic,
      active: true,
      annualDiscountPercent: starterDef.annualDiscountPercent,
    },
  });

  // 2. BUSINESS (New Recommended Plan)
  const bizDef = FOUR_TIER_PLANS.BUSINESS;
  // If a legacy 'BIZ' code exists, update its code/name or keep BUSINESS as primary
  const existingBiz = await prisma.subscriptionPlan.findFirst({
    where: { OR: [{ code: 'BUSINESS' }, { code: 'BIZ' }] },
  });

  if (existingBiz) {
    await prisma.subscriptionPlan.update({
      where: { id: existingBiz.id },
      data: {
        code: 'BUSINESS',
        name: bizDef.name,
        description: bizDef.description,
        priceMonthly: new Prisma.Decimal(bizDef.priceMonthly),
        priceYearly: new Prisma.Decimal(bizDef.priceYearly),
        currency: bizDef.currency,
        maxBranches: bizDef.limits.maxBranches,
        maxTechnicians: bizDef.limits.maxTechnicians,
        maxStorageGb: bizDef.limits.maxStorageGb,
        aiQueriesPerMonth: bizDef.limits.aiQueriesPerMonth,
        features: JSON.stringify(bizDef.features),
        badge: bizDef.badge,
        tierOrder: bizDef.tierOrder,
        isCustom: bizDef.isCustom,
        isPublic: bizDef.isPublic,
        active: true,
        annualDiscountPercent: bizDef.annualDiscountPercent,
      },
    });
  } else {
    await prisma.subscriptionPlan.create({
      data: {
        code: 'BUSINESS',
        name: bizDef.name,
        description: bizDef.description,
        priceMonthly: new Prisma.Decimal(bizDef.priceMonthly),
        priceYearly: new Prisma.Decimal(bizDef.priceYearly),
        currency: bizDef.currency,
        maxBranches: bizDef.limits.maxBranches,
        maxTechnicians: bizDef.limits.maxTechnicians,
        maxStorageGb: bizDef.limits.maxStorageGb,
        aiQueriesPerMonth: bizDef.limits.aiQueriesPerMonth,
        features: JSON.stringify(bizDef.features),
        badge: bizDef.badge,
        tierOrder: bizDef.tierOrder,
        isCustom: bizDef.isCustom,
        isPublic: bizDef.isPublic,
        active: true,
        annualDiscountPercent: bizDef.annualDiscountPercent,
      },
    });
  }

  // 3. ENTERPRISE
  const entDef = FOUR_TIER_PLANS.ENTERPRISE;
  await prisma.subscriptionPlan.upsert({
    where: { code: 'ENTERPRISE' },
    update: {
      name: entDef.name,
      description: entDef.description,
      priceMonthly: new Prisma.Decimal(entDef.priceMonthly),
      priceYearly: new Prisma.Decimal(entDef.priceYearly),
      currency: entDef.currency,
      maxBranches: entDef.limits.maxBranches,
      maxTechnicians: entDef.limits.maxTechnicians,
      maxStorageGb: entDef.limits.maxStorageGb,
      aiQueriesPerMonth: entDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(entDef.features),
      badge: entDef.badge,
      tierOrder: entDef.tierOrder,
      isCustom: entDef.isCustom,
      isPublic: entDef.isPublic,
      active: true,
      annualDiscountPercent: entDef.annualDiscountPercent,
    },
    create: {
      code: 'ENTERPRISE',
      name: entDef.name,
      description: entDef.description,
      priceMonthly: new Prisma.Decimal(entDef.priceMonthly),
      priceYearly: new Prisma.Decimal(entDef.priceYearly),
      currency: entDef.currency,
      maxBranches: entDef.limits.maxBranches,
      maxTechnicians: entDef.limits.maxTechnicians,
      maxStorageGb: entDef.limits.maxStorageGb,
      aiQueriesPerMonth: entDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(entDef.features),
      badge: entDef.badge,
      tierOrder: entDef.tierOrder,
      isCustom: entDef.isCustom,
      isPublic: entDef.isPublic,
      active: true,
      annualDiscountPercent: entDef.annualDiscountPercent,
    },
  });

  // 4. CUSTOM
  const customDef = FOUR_TIER_PLANS.CUSTOM;
  await prisma.subscriptionPlan.upsert({
    where: { code: 'CUSTOM' },
    update: {
      name: customDef.name,
      description: customDef.description,
      priceMonthly: new Prisma.Decimal(0),
      priceYearly: new Prisma.Decimal(0),
      currency: customDef.currency,
      maxBranches: customDef.limits.maxBranches,
      maxTechnicians: customDef.limits.maxTechnicians,
      maxStorageGb: customDef.limits.maxStorageGb,
      aiQueriesPerMonth: customDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(customDef.features),
      badge: customDef.badge,
      tierOrder: customDef.tierOrder,
      isCustom: true,
      isPublic: true,
      active: true,
      annualDiscountPercent: 0,
    },
    create: {
      code: 'CUSTOM',
      name: customDef.name,
      description: customDef.description,
      priceMonthly: new Prisma.Decimal(0),
      priceYearly: new Prisma.Decimal(0),
      currency: customDef.currency,
      maxBranches: customDef.limits.maxBranches,
      maxTechnicians: customDef.limits.maxTechnicians,
      maxStorageGb: customDef.limits.maxStorageGb,
      aiQueriesPerMonth: customDef.limits.aiQueriesPerMonth,
      features: JSON.stringify(customDef.features),
      badge: customDef.badge,
      tierOrder: customDef.tierOrder,
      isCustom: true,
      isPublic: true,
      active: true,
      annualDiscountPercent: 0,
    },
  });

  // 5. LEGACY PROFESSIONAL PLAN PRESERVATION
  // Mark 'PRO' as isPublic: false, active: false so it never shows in public pricing,
  // but existing subscriptions referring to it remain completely valid.
  const legacyPro = await prisma.subscriptionPlan.findUnique({ where: { code: 'PRO' } });
  if (legacyPro) {
    await prisma.subscriptionPlan.update({
      where: { code: 'PRO' },
      data: {
        isPublic: false,
        active: false,
        description: 'Legacy Professional Plan (Preserved for existing subscribers; not available for new checkout)',
      },
    });
    console.log('Legacy PRO plan marked inactive and hidden from customer-facing catalogue.');
  }

  // 6. Seed vehicle panel progress records for existing test job cards
  const jobCards = await prisma.jobCard.findMany({
    take: 5,
    include: { vehicle: true },
  });

  const standardPanels = [
    { code: 'HOOD', name: 'Front Hood', status: 'COMPLETED', service: 'Full TPU PPF Self-Healing' },
    { code: 'FRONT_BUMPER', name: 'Front Bumper & Grille', status: 'COMPLETED', service: 'Full TPU PPF Self-Healing' },
    { code: 'ROOF', name: 'Roof Panel', status: 'QUALITY_CHECK', service: 'High-Gloss Black PPF Wrap' },
    { code: 'DOOR_FL', name: 'Front Left Door', status: 'IN_PROGRESS', service: '10H Graphene Coating' },
    { code: 'DOOR_FR', name: 'Front Right Door', status: 'IN_PROGRESS', service: '10H Graphene Coating' },
    { code: 'DOOR_RL', name: 'Rear Left Door', status: 'PREPARATION', service: '3-Stage Paint Correction' },
    { code: 'DOOR_RR', name: 'Rear Right Door', status: 'PREPARATION', service: '3-Stage Paint Correction' },
    { code: 'QUARTER_L', name: 'Left Quarter Panel', status: 'APPROVED', service: 'Ceramic Glass Shield' },
    { code: 'QUARTER_R', name: 'Right Quarter Panel', status: 'APPROVED', service: 'Ceramic Glass Shield' },
    { code: 'REAR_BUMPER', name: 'Rear Bumper & Diffuser', status: 'PENDING', service: '10H Ceramic Coating' },
    { code: 'WHEELS', name: 'Forged Alloy Wheels (x4)', status: 'COMPLETED', service: 'Heat-Resistant Wheel Coating' },
  ];

  for (const jc of jobCards) {
    for (const p of standardPanels) {
      await prisma.vehiclePanelProgress.upsert({
        where: { jobCardId_panelCode: { jobCardId: jc.id, panelCode: p.code } },
        update: {
          panelName: p.name,
          status: p.status,
          serviceName: p.service,
          isCustomerVisible: true,
        },
        create: {
          jobCardId: jc.id,
          panelCode: p.code,
          panelName: p.name,
          status: p.status,
          serviceName: p.service,
          isCustomerVisible: true,
          beforePhotoUrl: '/uploads/sample_before.jpg',
          afterPhotoUrl: '/uploads/sample_after.jpg',
          notes: 'Standard studio quality pass inspection verified.',
        },
      });
    }
  }

  console.log(`Seeded standard panel progress records across ${jobCards.length} job cards.`);
  console.log('--- Pricing Sync Complete ---');
}

if (require.main === module) {
  syncPricingCatalog()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
}

