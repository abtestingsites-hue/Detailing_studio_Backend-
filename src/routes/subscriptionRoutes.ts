import { Router, Request, Response } from 'express';
import { subscriptionService } from '../services/subscriptionService';
import { entitlementService } from '../services/entitlementService';
import { getPaymentProvider } from '../modules/billing/providers';
import {
  FOUR_TIER_PLANS,
  ADDITIONAL_BRANCH_ADDON,
  THIRD_PARTY_BILLING_TERMS,
  DEFAULT_GST_RATE_PERCENT,
} from '../config/pricingPlans';

const router = Router();

/**
 * GET /api/billing/subscription - Get current tenant subscription
 */
router.get('/subscription', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const subscription = await subscriptionService.getTenantSubscription(tenantId);
    return res.json({ success: true, subscription });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/billing/plans - Get active plans catalogue with rich tier definitions and metadata
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const dbPlans = await subscriptionService.getPlans();
    return res.json({
      success: true,
      plans: dbPlans,
      planDefinitions: FOUR_TIER_PLANS,
      additionalBranchAddon: ADDITIONAL_BRANCH_ADDON,
      thirdPartyBillingTerms: THIRD_PARTY_BILLING_TERMS,
      defaultGstRate: DEFAULT_GST_RATE_PERCENT,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/billing/proration - Calculate upgrade/downgrade proration
 */
router.get('/proration', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const { plan, cycle = 'MONTHLY' } = req.query;
    if (!plan) return res.status(400).json({ success: false, error: 'Target plan required.' });

    const proration = await subscriptionService.calculateProration(
      tenantId,
      plan as string,
      cycle as 'MONTHLY' | 'YEARLY'
    );
    return res.json({ success: true, proration });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/billing/change-plan - Upgrade or switch plan
 */
router.post('/change-plan', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const targetPlan = req.body.planId || req.body.newPlanCode || req.body.code;
    const { billingCycle = 'MONTHLY', paymentMethod = 'GATEWAY' } = req.body;
    if (!targetPlan) return res.status(400).json({ success: false, error: 'Target planId or code required.' });

    const result = await subscriptionService.changePlan(tenantId, targetPlan, billingCycle, paymentMethod);
    return res.json({
      success: true,
      message: `Successfully changed subscription to ${result.subscription.plan.name}`,
      ...result
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/billing/cancel - Cancel tenant subscription
 */
router.post('/cancel', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const { reason = 'Not specified', immediate = false } = req.body;
    const result = await subscriptionService.cancelSubscription(tenantId, reason, immediate);
    return res.json({ success: true, message: 'Subscription cancellation scheduled.', subscription: result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/billing/invoices - Get B2B subscription invoices
 */
router.get('/invoices', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const invoices = await subscriptionService.getInvoices(tenantId);
    return res.json({ success: true, invoices });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/billing/usage & /api/billing/quotas - Get real-time usage meters, 80% warnings & quotas
 */
router.get(['/usage', '/quotas'], async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const overview = await entitlementService.getUsageOverview(tenantId);
    return res.json({ success: true, ...overview });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/billing/checkout - Initiate payment provider checkout
 */
router.post('/checkout', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    if (!tenantId) return res.status(400).json({ success: false, error: 'Tenant context required.' });

    const { planId, billingCycle = 'MONTHLY', gateway = 'MOCK_SANDBOX' } = req.body;
    const plan = await subscriptionService.getPlan(planId);
    if (!plan) return res.status(404).json({ success: false, error: 'Plan not found.' });

    const provider = getPaymentProvider(gateway);
    const amount = Number(billingCycle === 'YEARLY' ? plan.priceYearly : plan.priceMonthly);

    const session = await provider.createCheckoutSession({
      tenantId,
      planId: plan.id,
      planName: plan.name,
      amount,
      currency: plan.currency,
      billingCycle,
      successUrl: `${req.protocol}://${req.get('host')}/settings/billing?status=success`,
      cancelUrl: `${req.protocol}://${req.get('host')}/settings/billing?status=cancelled`,
      customerEmail: req.user?.email
    });

    return res.json({ success: true, session });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/billing/webhooks - Webhook receiver with signature verification & idempotency
 */
router.post('/webhooks', async (req: Request, res: Response) => {
  try {
    const gateway = (req.headers['x-payment-gateway'] as string) || 'MOCK_SANDBOX';
    const signature = (req.headers['x-webhook-signature'] as string) || '';

    const provider = getPaymentProvider(gateway);
    const isValid = provider.verifyWebhookSignature(JSON.stringify(req.body), signature);

    if (!isValid && process.env.NODE_ENV === 'production') {
      return res.status(401).json({ success: false, error: 'Invalid webhook signature.' });
    }

    const eventResult = await provider.processWebhook(req.body);

    const eventId = req.body.id || req.body.event_id || `evt_${Date.now()}`;
    const dedupe = await subscriptionService.recordWebhookEvent(
      eventId,
      eventResult.eventType,
      eventResult.tenantId || (await req.tenantId) || 'system',
      req.body
    );

    if (dedupe.duplicate) {
      return res.json({ success: true, message: 'Webhook event already processed (idempotent duplicate).' });
    }

    return res.json({ success: true, eventResult });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/billing/custom-enquiry - Public & Tenant endpoint for Custom Tier inquiries
 */
router.post('/custom-enquiry', async (req: Request, res: Response) => {
  try {
    const {
      companyName,
      businessName,
      contactPerson,
      name,
      email,
      phone,
      city,
      state,
      branchCount = 1,
      staffCount = 5,
      employeeCount,
      businessCategory,
      customRequirements,
      integrationRequirements,
      expectedUsage,
    } = req.body;

    const bName = businessName || companyName;
    const cPerson = contactPerson || name;

    if (!bName || !cPerson || !email || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Company name, contact person, email, and phone number are required.',
      });
    }

    const { prisma } = await import('../prisma');

    const lead = await prisma.platformLead.create({
      data: {
        businessName: bName.trim(),
        contactPerson: cPerson.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        city: city?.trim() || null,
        state: state?.trim() || null,
        businessCategory: businessCategory || 'DETAILING_STUDIO',
        branchCount: Number(branchCount) || 1,
        employeeCount: Number(employeeCount || staffCount) || 5,
        interestedPlan: 'CUSTOM',
        stage: 'NEW',
        customRequirements: customRequirements || null,
        integrationRequirements: integrationRequirements || null,
        expectedUsage: expectedUsage || null,
        source: 'CUSTOM_PRICING_ENQUIRY',
        activities: {
          create: {
            type: 'NOTE',
            title: 'Custom Enterprise Tier Quotation Request Received',
            description: `Prospective studio ${bName} requested custom enterprise pricing. Requested: ${branchCount} branches, ${staffCount} staff. Requirements: ${customRequirements || 'Standard franchise tier'}.`,
            performedBy: 'INBOUND_PRICING_ENGINE',
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Custom enterprise quotation request submitted successfully. Our enterprise team will contact you within 24 hours.',
      leadId: lead.id,
      lead,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

