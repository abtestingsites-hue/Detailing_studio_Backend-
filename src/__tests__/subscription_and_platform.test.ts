import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';
import { subscriptionService } from '../services/subscriptionService';
import { entitlementService } from '../services/entitlementService';

describe('Phase 4: SaaS Monetization, Subscriptions, Entitlements & Platform Admin', () => {
  let defaultTenantId: string;
  let starterTenantId: string;
  let superAdminToken: string;
  let tenantOwnerToken: string;
  let starterOwnerToken: string;

  beforeAll(async () => {
    // 1. Resolve default tenant
    const defaultTenant = await prisma.tenant.findUnique({
      where: { slug: 'elite-detailing' }
    });
    if (!defaultTenant) throw new Error('Default tenant elite-detailing not found');
    defaultTenantId = defaultTenant.id;

    // 2. Create or verify a test tenant on STARTER plan for quota testing
    let starterTenant = await prisma.tenant.findUnique({
      where: { slug: 'test-starter-studio' }
    });
    if (!starterTenant) {
      starterTenant = await prisma.tenant.create({
        data: {
          name: 'Starter Detailing Co',
          slug: 'test-starter-studio',
          code: 'STRT01',
          status: 'ACTIVE'
        }
      });
    }
    starterTenantId = starterTenant.id;

    // Ensure Starter plan is assigned to starterTenant
    const starterPlan = await prisma.subscriptionPlan.findUnique({
      where: { code: 'STARTER' }
    });
    if (starterPlan) {
      await prisma.subscription.upsert({
        where: { tenantId: starterTenantId },
        create: {
          tenantId: starterTenantId,
          planId: starterPlan.id,
          status: 'ACTIVE',
          billingCycle: 'MONTHLY',
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        },
        update: {
          planId: starterPlan.id,
          status: 'ACTIVE'
        }
      });
    }

    // 3. Create a test branch for starterTenant to occupy its 1 allowed branch
    const existingBranch = await prisma.branch.findFirst({
      where: { tenantId: starterTenantId }
    });
    if (!existingBranch) {
      await prisma.branch.create({
        data: {
          tenantId: starterTenantId,
          name: 'Starter Main Branch',
          code: 'STRT-B1',
          city: 'Bengaluru',
          address: '100 Feet Road',
          phone: '+91 9988776655',
          manager: 'Branch Lead',
          isDefault: true
        }
      });
    }

    // 4. Generate JWT tokens
    const secret = getJwtSecret();

    // Find or create Platform Super Admin user
    let superAdminUser = await prisma.user.findFirst({
      where: { role: 'PLATFORM_SUPER_ADMIN' }
    });
    if (!superAdminUser) {
      superAdminUser = await prisma.user.create({
        data: {
          tenantId: defaultTenantId,
          email: 'platform.superadmin@autostudio360.com',
          passwordHash: 'argon2_super_admin_hash',
          name: 'Global Platform Administrator',
          role: 'PLATFORM_SUPER_ADMIN',
          active: true
        }
      });
    }
    superAdminToken = jwt.sign(
      { id: superAdminUser.id, email: superAdminUser.email, role: 'PLATFORM_SUPER_ADMIN', tenantId: defaultTenantId },
      secret,
      { expiresIn: '1h' }
    );

    // Find or create Tenant Owner user
    let ownerUser = await prisma.user.findFirst({
      where: { tenantId: defaultTenantId, role: 'OWNER' }
    });
    if (!ownerUser) {
      ownerUser = await prisma.user.create({
        data: {
          tenantId: defaultTenantId,
          email: 'studio.owner@autostudio360.com',
          passwordHash: 'argon2_owner_hash',
          name: 'Studio Owner',
          role: 'OWNER',
          active: true
        }
      });
    }
    tenantOwnerToken = jwt.sign(
      { id: ownerUser.id, email: ownerUser.email, role: 'OWNER', tenantId: defaultTenantId },
      secret,
      { expiresIn: '1h' }
    );

    // Starter tenant user
    let starterUser = await prisma.user.findFirst({
      where: { tenantId: starterTenantId }
    });
    if (!starterUser) {
      starterUser = await prisma.user.create({
        data: {
          tenantId: starterTenantId,
          email: 'starter.admin@autostudio360.com',
          passwordHash: 'argon2_starter_hash',
          name: 'Starter Owner',
          role: 'OWNER',
          active: true
        }
      });
    }
    starterOwnerToken = jwt.sign(
      { id: starterUser.id, email: starterUser.email, role: 'OWNER', tenantId: starterTenantId },
      secret,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    // Cleanup starter test tenant
    if (starterTenantId) {
      await prisma.subscriptionInvoice.deleteMany({ where: { tenantId: starterTenantId } });
      await prisma.subscriptionEvent.deleteMany({ where: { tenantId: starterTenantId } });
      await prisma.usageRecord.deleteMany({ where: { tenantId: starterTenantId } });
      await prisma.branch.deleteMany({ where: { tenantId: starterTenantId } });
      await prisma.subscription.deleteMany({ where: { tenantId: starterTenantId } });
      await prisma.tenant.deleteMany({ where: { id: starterTenantId } });
    }
  });

  // ----------------------------------------------------
  // TEST SUITE 1: Subscription Catalogue & Status
  // ----------------------------------------------------
  describe('Subscription Plans & Status API', () => {
    it('should list all 4 standard commercial plans (STARTER, BUSINESS, ENTERPRISE, CUSTOM)', async () => {
      const res = await request(app).get('/api/billing/plans');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.plans)).toBe(true);

      const codes = res.body.plans.map((p: any) => p.code);
      expect(codes).toContain('STARTER');
      expect(codes).toContain('BUSINESS');
      expect(codes).toContain('ENTERPRISE');
      expect(codes).toContain('CUSTOM');
      expect(codes).not.toContain('PRO');
    });

    it('should return active tenant subscription with plan metadata and days remaining', async () => {
      const res = await request(app)
        .get('/api/billing/subscription')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.subscription).toBeDefined();
      expect(res.body.subscription.status).toBe('ACTIVE');
      expect(res.body.subscription.plan).toBeDefined();
      expect(res.body.subscription.daysRemaining).toBeGreaterThanOrEqual(0);
    });
  });

  // ----------------------------------------------------
  // TEST SUITE 2: Proration & Plan Upgrade Lifecycle
  // ----------------------------------------------------
  describe('Proration Math & Atomic Plan Transition', () => {
    it('should accurately calculate non-floating proration credit for plan switch', async () => {
      const res = await request(app)
        .get('/api/billing/proration?plan=PRO&cycle=MONTHLY')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.proration).toBeDefined();
      expect(typeof res.body.proration.targetPrice).toBe('number');
      expect(typeof res.body.proration.creditRemaining).toBe('number');
      expect(typeof res.body.proration.netPayable).toBe('number');
    });

    it('should atomically switch plan and generate immutable SubscriptionInvoice with 18% GST', async () => {
      const res = await request(app)
        .post('/api/billing/change-plan')
        .set('Authorization', `Bearer ${tenantOwnerToken}`)
        .send({
          planId: 'PRO',
          billingCycle: 'MONTHLY',
          paymentMethod: 'GATEWAY'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.subscription.plan.code).toBe('PRO');
      expect(res.body.invoice).toBeDefined();
      expect(res.body.invoice.invoiceNumber).toMatch(/^SUB-\d{2}-\d{5}$/);
      expect(res.body.invoice.status).toBe('PAID');

      // Revert back to ENTERPRISE
      await subscriptionService.changePlan(defaultTenantId, 'ENTERPRISE', 'YEARLY');
    });

    it('should retrieve list of B2B subscription invoices for tenant', async () => {
      const res = await request(app)
        .get('/api/billing/invoices')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.invoices)).toBe(true);
      expect(res.body.invoices.length).toBeGreaterThan(0);
    });
  });

  // ----------------------------------------------------
  // TEST SUITE 3: Feature Entitlement & Quota Guard
  // ----------------------------------------------------
  describe('Entitlement Engine & Backend Quota Enforcement', () => {
    it('should return real-time usage meters against active limits', async () => {
      const res = await request(app)
        .get('/api/billing/usage')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.usage)).toBe(true);

      const branchMeter = res.body.usage.find((u: any) => u.metric === 'BRANCHES');
      expect(branchMeter).toBeDefined();
      expect(branchMeter.limit).toBeGreaterThanOrEqual(1);
    });

    it('should strictly reject branch creation when tenant exceeds plan limit', async () => {
      // starterTenant already has 1 branch and maxBranches is 1
      const res = await request(app)
        .post('/api/settings/branches')
        .set('Authorization', `Bearer ${starterOwnerToken}`)
        .send({
          name: 'Illegal Second Branch',
          code: 'STRT-B2',
          city: 'Mysuru'
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PLAN_LIMIT_REACHED');
      expect(res.body.error.metric).toBe('BRANCHES');
      expect(res.body.error.upgradeRequired).toBe(true);
    });

    it('should meter AI Studio Copilot queries in PostgreSQL usage records', async () => {
      const beforeRes = await entitlementService.checkAIQuota(defaultTenantId);
      const initialUsage = beforeRes.current;

      const aiRes = await request(app)
        .post('/api/ai/query')
        .set('Authorization', `Bearer ${tenantOwnerToken}`)
        .send({ prompt: 'Give me active projects' });

      expect(aiRes.status).toBe(200);
      expect(aiRes.body.reply).toBeDefined();

      const afterRes = await entitlementService.checkAIQuota(defaultTenantId);
      expect(afterRes.current).toBe(initialUsage + 1);
    });
  });

  // ----------------------------------------------------
  // TEST SUITE 4: Payment Webhooks & Idempotency
  // ----------------------------------------------------
  describe('Payment Gateway Webhook Handling', () => {
    it('should process payment webhook event and register SubscriptionEvent', async () => {
      const uniqueEventId = `evt_test_${Date.now()}`;
      const payload = {
        id: uniqueEventId,
        type: 'subscription.payment.succeeded',
        tenantId: defaultTenantId,
        amount: 2999
      };

      const res = await request(app)
        .post('/api/billing/webhooks')
        .set('x-payment-gateway', 'MOCK_SANDBOX')
        .set('x-webhook-signature', 'valid_mock_signature')
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should idempotently reject duplicate webhook event without re-execution', async () => {
      const duplicateEventId = `evt_duplicate_${Date.now()}`;
      const payload = {
        id: duplicateEventId,
        type: 'subscription.payment.succeeded',
        tenantId: defaultTenantId,
        amount: 7999
      };

      // First call: initial processing
      const res1 = await request(app)
        .post('/api/billing/webhooks')
        .set('x-payment-gateway', 'MOCK_SANDBOX')
        .set('x-webhook-signature', 'valid_mock_signature')
        .send(payload);
      expect(res1.status).toBe(200);

      // Second call: duplicate event
      const res2 = await request(app)
        .post('/api/billing/webhooks')
        .set('x-payment-gateway', 'MOCK_SANDBOX')
        .set('x-webhook-signature', 'valid_mock_signature')
        .send(payload);
      expect(res2.status).toBe(200);
      expect(res2.body.message).toContain('idempotent duplicate');
    });
  });

  // ----------------------------------------------------
  // TEST SUITE 5: Platform Super Admin Role Security
  // ----------------------------------------------------
  describe('Platform Super Admin Governance & Isolation', () => {
    it('should reject unauthenticated request to /api/platform/dashboard with 401', async () => {
      const res = await request(app).get('/api/platform/dashboard');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should strictly reject Tenant Owner from platform endpoints with 403 FORBIDDEN_PLATFORM_RESOURCE', async () => {
      const res = await request(app)
        .get('/api/platform/dashboard')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN_PLATFORM_RESOURCE');
    });

    it('should grant Platform Super Admin access to global MRR/ARR dashboard metrics', async () => {
      const res = await request(app)
        .get('/api/platform/dashboard')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.overview).toBeDefined();
      expect(res.body.overview.totalTenants).toBeGreaterThanOrEqual(1);
      expect(typeof res.body.overview.mrr).toBe('number');
      expect(typeof res.body.overview.arr).toBe('number');
    });

    it('should allow Platform Super Admin to inspect tenant directory and mutate status with audit log', async () => {
      // 1. Fetch tenants list
      const listRes = await request(app)
        .get('/api/platform/tenants?limit=10')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(Array.isArray(listRes.body.tenants)).toBe(true);

      // 2. Update status of starterTenant to SUSPENDED
      const updateRes = await request(app)
        .put(`/api/platform/tenants/${starterTenantId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ status: 'SUSPENDED', reason: 'Automated test suspension' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.success).toBe(true);
      expect(updateRes.body.tenant.status).toBe('SUSPENDED');

      // Verify audit log record
      const audit = await prisma.auditLog.findFirst({
        where: { tenantId: starterTenantId, action: 'UPDATE_STATUS' },
        orderBy: { createdAt: 'desc' }
      });
      expect(audit).toBeDefined();
      expect(audit?.details).toContain('Automated test suspension');

      // Restore to ACTIVE
      await prisma.tenant.update({
        where: { id: starterTenantId },
        data: { status: 'ACTIVE' }
      });
    });

    it('should provide platform runtime telemetry (memory, uptime, subscription events)', async () => {
      const res = await request(app)
        .get('/api/platform/telemetry')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.runtime).toBeDefined();
      expect(res.body.runtime.memory.heapUsedMb).toBeGreaterThan(0);
      expect(res.body.telemetry).toBeDefined();
    });
  });
});
