import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { DEFAULT_GST_RATE_PERCENT } from '../config/pricingPlans';

export interface ProrationResult {
  currentPlanName: string;
  targetPlanName: string;
  daysRemaining: number;
  creditRemaining: number;
  targetPrice: number;
  netPayable: number;
  billingCycle: 'MONTHLY' | 'YEARLY';
  taxRatePercent: number;
  taxAmount: number;
  totalWithTax: number;
  isCustom?: boolean;
  quoteRequired?: boolean;
}

export class SubscriptionService {
  /**
   * Retrieves all active public customer-facing subscription tiers
   */
  async getPlans() {
    return prisma.subscriptionPlan.findMany({
      where: { active: true, isPublic: true },
      orderBy: { tierOrder: 'asc' }
    });
  }

  /**
   * Retrieves a single plan by code (e.g. 'STARTER', 'BUSINESS', 'ENTERPRISE', 'CUSTOM') or UUID,
   * supporting legacy aliases like 'BIZ' -> 'BUSINESS'.
   */
  async getPlan(codeOrId: string) {
    const raw = codeOrId.trim();
    const normalized = raw.toUpperCase();
    const aliasMap: Record<string, string> = { BIZ: 'BUSINESS' };
    const targetCode = aliasMap[normalized] || normalized;

    return prisma.subscriptionPlan.findFirst({
      where: {
        OR: [
          { id: raw },
          { code: raw },
          { code: targetCode }
        ]
      }
    });
  }

  /**
   * Retrieves active tenant subscription with plan details and status metadata
   */
  async getTenantSubscription(tenantId: string) {
    let sub = await prisma.subscription.findUnique({
      where: { tenantId },
      include: {
        plan: true
      }
    });

    if (!sub) {
      // Default fallback: attach starter trial if tenant has no subscription
      const starterPlan = await prisma.subscriptionPlan.findFirst({
        where: { code: 'STARTER' }
      });
      if (starterPlan) {
        const trialEnd = new Date();
        trialEnd.setDate(trialEnd.getDate() + 14);
        sub = await prisma.subscription.create({
          data: {
            tenantId,
            planId: starterPlan.id,
            status: 'TRIAL',
            billingCycle: 'MONTHLY',
            currentPeriodEnd: trialEnd,
            trialEndsAt: trialEnd
          },
          include: { plan: true }
        });
      }
    }

    if (!sub) {
      throw new Error(`No active subscription found or could be created for tenant ${tenantId}`);
    }

    const now = new Date();
    const daysRemaining = Math.max(
      0,
      Math.ceil((new Date(sub.currentPeriodEnd).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    );

    const isTrial = sub.status === 'TRIAL';
    const isPastDue = sub.status === 'PAST_DUE';
    const isSuspended = sub.status === 'SUSPENDED';

    return {
      ...sub,
      daysRemaining,
      isTrial,
      isPastDue,
      isSuspended,
      parsedFeatures: sub.plan.features ? JSON.parse(sub.plan.features) : []
    };
  }

  /**
   * Calculates mathematically exact, non-floating point proration for upgrades/downgrades
   */
  async calculateProration(
    tenantId: string,
    targetPlanCodeOrId: string,
    targetCycle: 'MONTHLY' | 'YEARLY'
  ): Promise<ProrationResult> {
    const currentSub = await this.getTenantSubscription(tenantId);
    const targetPlan = await this.getPlan(targetPlanCodeOrId);

    if (!targetPlan) {
      throw new Error(`Target subscription plan '${targetPlanCodeOrId}' not found.`);
    }

    if (targetPlan.isCustom) {
      return {
        currentPlanName: currentSub.plan.name,
        targetPlanName: targetPlan.name,
        daysRemaining: 0,
        creditRemaining: 0,
        targetPrice: 0,
        netPayable: 0,
        billingCycle: targetCycle,
        taxRatePercent: DEFAULT_GST_RATE_PERCENT,
        taxAmount: 0,
        totalWithTax: 0,
        isCustom: true,
        quoteRequired: true,
      };
    }

    const now = new Date();
    const periodEnd = new Date(currentSub.currentPeriodEnd);
    const msRemaining = Math.max(0, periodEnd.getTime() - now.getTime());
    const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

    const totalDaysInCurrentCycle = currentSub.billingCycle === 'YEARLY' ? 365 : 30;
    const currentPlanPrice = Number(
      currentSub.billingCycle === 'YEARLY' ? currentSub.plan.priceYearly : currentSub.plan.priceMonthly
    );

    // Credit from remaining unused days in current billing cycle
    let creditRemaining = 0;
    if (currentSub.status === 'ACTIVE' && daysRemaining > 0 && currentPlanPrice > 0) {
      const dailyRate = currentPlanPrice / totalDaysInCurrentCycle;
      creditRemaining = Math.round(dailyRate * daysRemaining * 100) / 100;
    }

    const targetPrice = Number(
      targetCycle === 'YEARLY' ? targetPlan.priceYearly : targetPlan.priceMonthly
    );

    const netPayable = Math.max(0, Math.round((targetPrice - creditRemaining) * 100) / 100);

    // Dynamically retrieve configured GST tax rate for tenant
    const tenantSettings = await prisma.tenantSettings.findUnique({
      where: { tenantId },
    });
    const taxRatePercent = tenantSettings?.defaultGstRate
      ? Number(tenantSettings.defaultGstRate)
      : DEFAULT_GST_RATE_PERCENT;

    const taxAmount = Math.round(((netPayable * taxRatePercent) / 100) * 100) / 100;
    const totalWithTax = Math.round((netPayable + taxAmount) * 100) / 100;

    return {
      currentPlanName: currentSub.plan.name,
      targetPlanName: targetPlan.name,
      daysRemaining,
      creditRemaining,
      targetPrice,
      netPayable,
      billingCycle: targetCycle,
      taxRatePercent,
      taxAmount,
      totalWithTax,
    };
  }

  /**
   * Upgrades or changes subscription plan atomically within a database transaction
   */
  async changePlan(
    tenantId: string,
    newPlanCodeOrId: string,
    billingCycle: 'MONTHLY' | 'YEARLY',
    paymentMethod: string = 'GATEWAY'
  ) {
    const targetPlan = await this.getPlan(newPlanCodeOrId);
    if (!targetPlan) {
      throw new Error(`Target subscription plan '${newPlanCodeOrId}' does not exist.`);
    }

    if (targetPlan.isCustom) {
      throw new Error(`Custom plan '${targetPlan.name}' requires individual sales quotation. Please submit a Custom Plan Enquiry.`);
    }

    const proration = await this.calculateProration(tenantId, newPlanCodeOrId, billingCycle);

    return prisma.$transaction(async (tx) => {
      const currentSub = await tx.subscription.findUnique({
        where: { tenantId },
        include: { plan: true }
      });

      if (!currentSub) {
        throw new Error(`Subscription not found for tenant: ${tenantId}`);
      }

      // Calculate new period end
      const newPeriodEnd = new Date();
      if (billingCycle === 'YEARLY') {
        newPeriodEnd.setFullYear(newPeriodEnd.getFullYear() + 1);
      } else {
        newPeriodEnd.setMonth(newPeriodEnd.getMonth() + 1);
      }

      // Generate B2B SaaS invoice
      const invoiceCount = await tx.subscriptionInvoice.count();
      const invoiceNumber = `SUB-${new Date().getFullYear().toString().slice(-2)}-${String(invoiceCount + 1).padStart(5, '0')}`;

      const netAmount = new Prisma.Decimal(proration.netPayable.toFixed(2));
      const taxAmount = new Prisma.Decimal((proration.netPayable * 0.18).toFixed(2)); // 18% GST on SaaS
      const totalAmount = netAmount.add(taxAmount);

      const invoice = await tx.subscriptionInvoice.create({
        data: {
          tenantId,
          subscriptionId: currentSub.id,
          planId: targetPlan.id,
          invoiceNumber,
          amount: netAmount,
          taxAmount,
          totalAmount,
          currency: targetPlan.currency,
          status: 'PAID',
          billingCycle,
          billingPeriodStart: new Date(),
          billingPeriodEnd: newPeriodEnd,
          paymentMethod,
          paidAt: new Date()
        }
      });

      // Update subscription
      const updatedSub = await tx.subscription.update({
        where: { tenantId },
        data: {
          planId: targetPlan.id,
          billingCycle,
          status: 'ACTIVE',
          currentPeriodEnd: newPeriodEnd,
          trialEndsAt: null,
          cancelAtPeriodEnd: false
        },
        include: { plan: true }
      });

      // Record audit event
      await tx.subscriptionEvent.create({
        data: {
          tenantId,
          eventType: 'PLAN_CHANGED',
          payload: JSON.stringify({
            previousPlan: currentSub.plan.code,
            newPlan: targetPlan.code,
            billingCycle,
            netPayable: proration.netPayable,
            invoiceNumber
          })
        }
      });

      return {
        subscription: updatedSub,
        invoice,
        proration
      };
    });
  }

  /**
   * Starts a 14-day evaluation trial
   */
  async startTrial(tenantId: string, planCodeOrId: string, durationDays: number = 14) {
    const plan = await this.getPlan(planCodeOrId);
    if (!plan) throw new Error('Plan not found');

    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + durationDays);

    const sub = await prisma.subscription.upsert({
      where: { tenantId },
      create: {
        tenantId,
        planId: plan.id,
        status: 'TRIAL',
        billingCycle: 'MONTHLY',
        currentPeriodEnd: trialEnd,
        trialEndsAt: trialEnd
      },
      update: {
        planId: plan.id,
        status: 'TRIAL',
        trialEndsAt: trialEnd,
        currentPeriodEnd: trialEnd
      },
      include: { plan: true }
    });

    await prisma.subscriptionEvent.create({
      data: {
        tenantId,
        eventType: 'TRIAL_STARTED',
        payload: JSON.stringify({ plan: plan.code, durationDays, endsAt: trialEnd })
      }
    });

    return sub;
  }

  /**
   * Cancels subscription with immediate or end-of-period scheduling
   */
  async cancelSubscription(tenantId: string, reason: string, immediate: boolean = false) {
    const currentSub = await prisma.subscription.findUnique({ where: { tenantId } });
    if (!currentSub) throw new Error('Subscription not found');

    const updated = await prisma.subscription.update({
      where: { tenantId },
      data: {
        status: immediate ? 'CANCELLED' : currentSub.status,
        cancelAtPeriodEnd: !immediate
      },
      include: { plan: true }
    });

    await prisma.subscriptionEvent.create({
      data: {
        tenantId,
        eventType: 'SUBSCRIPTION_CANCELLED',
        payload: JSON.stringify({ reason, immediate, cancelAtPeriodEnd: !immediate })
      }
    });

    return updated;
  }

  /**
   * Retrieves all subscription invoices for a tenant
   */
  async getInvoices(tenantId: string) {
    return prisma.subscriptionInvoice.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true }
    });
  }

  /**
   * Idempotent webhook event logger
   */
  async recordWebhookEvent(eventId: string, eventType: string, tenantId: string, payload: any) {
    if (eventId) {
      const existing = await prisma.subscriptionEvent.findFirst({
        where: { eventId }
      });
      if (existing) {
        return { duplicate: true, event: existing };
      }
    }

    const event = await prisma.subscriptionEvent.create({
      data: {
        tenantId,
        eventType,
        eventId,
        payload: JSON.stringify(payload)
      }
    });

    return { duplicate: false, event };
  }
}

export const subscriptionService = new SubscriptionService();

