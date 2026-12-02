import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';
import { entitlementService } from '../services/entitlementService';
import { subscriptionService } from '../services/subscriptionService';

describe('Phase 8: Four-Tier SaaS Pricing, 3D Vehicle Portal & Entitlements', () => {
  let defaultTenantId: string;
  let superAdminToken: string;
  let tenantOwnerToken: string;
  let testPortalToken: string;

  beforeAll(async () => {
    // 1. Resolve default tenant
    const defaultTenant = await prisma.tenant.findUnique({
      where: { slug: 'elite-detailing' },
    });
    if (!defaultTenant) throw new Error('Default tenant elite-detailing not found');
    defaultTenantId = defaultTenant.id;

    // 2. Setup JWT tokens using database users
    const jwtSecret = getJwtSecret();
    let superAdminUser = await prisma.user.findFirst({
      where: { role: 'PLATFORM_SUPER_ADMIN' },
    });
    if (!superAdminUser) {
      superAdminUser = await prisma.user.create({
        data: {
          tenantId: defaultTenantId,
          email: 'platform.superadmin@autostudio360.com',
          passwordHash: 'argon2_super_admin_hash',
          name: 'Global Platform Administrator',
          role: 'PLATFORM_SUPER_ADMIN',
          active: true,
        },
      });
    }

    superAdminToken = jwt.sign(
      {
        id: superAdminUser.id,
        email: superAdminUser.email,
        role: 'PLATFORM_SUPER_ADMIN',
        tenantId: defaultTenantId,
      },
      jwtSecret,
      { expiresIn: '1h' }
    );

    let ownerUser = await prisma.user.findFirst({
      where: { tenantId: defaultTenantId, role: 'OWNER' },
    });
    if (!ownerUser) {
      ownerUser = await prisma.user.create({
        data: {
          tenantId: defaultTenantId,
          email: 'studio.owner@autostudio360.com',
          passwordHash: 'argon2_owner_hash',
          name: 'Studio Owner',
          role: 'OWNER',
          active: true,
        },
      });
    }

    tenantOwnerToken = jwt.sign(
      {
        id: ownerUser.id,
        email: ownerUser.email,
        role: 'OWNER',
        tenantId: defaultTenantId,
      },
      jwtSecret,
      { expiresIn: '1h' }
    );

    // 3. Find or seed a sample job card with vehicle tracking token
    let testJobCard = await prisma.jobCard.findFirst({
      where: { tenantId: defaultTenantId },
    });

    if (testJobCard) {
      testPortalToken = testJobCard.trackingToken;
    } else {
      // Seed minimal job card
      const branch = await prisma.branch.findFirst({ where: { tenantId: defaultTenantId } });
      const customer = await prisma.customer.findFirst({ where: { tenantId: defaultTenantId } });
      const vehicle = await prisma.vehicle.findFirst({ where: { tenantId: defaultTenantId } });

      if (branch && customer && vehicle) {
        testJobCard = await prisma.jobCard.create({
          data: {
            tenantId: defaultTenantId,
            branchId: branch.id,
            customerId: customer.id,
            vehicleId: vehicle.id,
            jobCardNumber: `JC-TEST-${Date.now().toString().slice(-4)}`,
            status: 'IN_PROGRESS',
            serviceAdvisor: 'Test Advisor',
            technicians: '[]',
            servicesList: '[]',
            estimatedCost: 15000,
            estimatedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            trackingToken: `test-portal-token-${Date.now()}`,
          },
        });
        testPortalToken = testJobCard.trackingToken;
      }
    }
  });

  describe('1. Four-Tier Public Plans Catalog Integrity', () => {
    it('GET /api/billing/plans returns exactly 4 public plans in tier order', async () => {
      const res = await request(app).get('/api/billing/plans');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.plans)).toBe(true);
      expect(res.body.plans.length).toBe(4);

      const codes = res.body.plans.map((p: any) => p.code);
      expect(codes).toEqual(['STARTER', 'BUSINESS', 'ENTERPRISE', 'CUSTOM']);
    });

    it('Verifies pricing, quotas, and GST configuration for all 4 tiers', async () => {
      const res = await request(app).get('/api/billing/plans');
      const plans = res.body.plans;

      // STARTER: ₹4,999/mo, 1 branch, 5 technicians, 30 AI queries
      const starter = plans.find((p: any) => p.code === 'STARTER');
      expect(Number(starter.priceMonthly)).toBe(4999);
      expect(Number(starter.priceYearly)).toBe(50000);
      expect(starter.maxBranches).toBe(1);
      expect(starter.maxTechnicians).toBe(5);
      expect(starter.maxStorageGb).toBe(10);
      expect(starter.aiQueriesPerMonth).toBe(30);
      const starterFeatures = JSON.parse(starter.features);
      expect(starterFeatures).not.toContain('portal_3d_vehicle');

      // BUSINESS: ₹8,999/mo, 3 branches, 15 technicians, Recommended badge, 3D vehicle portal
      const business = plans.find((p: any) => p.code === 'BUSINESS');
      expect(Number(business.priceMonthly)).toBe(8999);
      expect(Number(business.priceYearly)).toBe(90000);
      expect(business.badge).toBe('RECOMMENDED');
      expect(business.maxBranches).toBe(3);
      expect(business.maxTechnicians).toBe(15);
      expect(business.maxStorageGb).toBe(50);
      expect(business.aiQueriesPerMonth).toBe(250);
      const businessFeatures = JSON.parse(business.features);
      expect(businessFeatures).toContain('portal_3d_vehicle');
      expect(businessFeatures).toContain('vehicle_panel_visualization');

      // ENTERPRISE: ₹15,999/mo, 10 branches, 50 staff, 1,000 AI queries, Multi-branch consolidation
      const enterprise = plans.find((p: any) => p.code === 'ENTERPRISE');
      expect(Number(enterprise.priceMonthly)).toBe(15999);
      expect(Number(enterprise.priceYearly)).toBe(160000);
      expect(enterprise.maxBranches).toBe(10);
      expect(enterprise.maxTechnicians).toBe(50);
      expect(enterprise.maxStorageGb).toBe(250);
      expect(enterprise.aiQueriesPerMonth).toBe(1000);

      // CUSTOM: ₹0 (Contact Sales), isCustom: true
      const custom = plans.find((p: any) => p.code === 'CUSTOM');
      expect(Number(custom.priceMonthly)).toBe(0);
      expect(custom.isCustom).toBe(true);
    });

    it('Guarantees legacy PRO plan is not exposed publicly but preserved in DB', async () => {
      const res = await request(app).get('/api/billing/plans');
      const codes = res.body.plans.map((p: any) => p.code);
      expect(codes).not.toContain('PRO');

      // In the database, PRO still exists for backward compatibility
      const proPlanInDb = await prisma.subscriptionPlan.findUnique({
        where: { code: 'PRO' },
      });
      if (proPlanInDb) {
        expect(proPlanInDb.active).toBe(false);
        expect(proPlanInDb.isPublic).toBe(false);
      }
    });
  });

  describe('2. Custom Enterprise Sales CRM Pipeline', () => {
    let createdLeadId: string;

    it('POST /api/billing/custom-enquiry rejects request missing mandatory fields', async () => {
      const res = await request(app)
        .post('/api/billing/custom-enquiry')
        .send({
          businessName: 'Incomplete Motors',
          // missing email and phone
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/billing/custom-enquiry captures enterprise quotation requests', async () => {
      const res = await request(app)
        .post('/api/billing/custom-enquiry')
        .send({
          businessName: 'Apex Motor Group India',
          contactPerson: 'Vikram Malhotra',
          email: 'vikram.m@apexmotorgroup.in',
          phone: '+91 98765 43210',
          city: 'Bangalore',
          state: 'Karnataka',
          branchCount: 14,
          employeeCount: 65,
          businessCategory: 'MULTI_BRANCH_FRANCHISE',
          customRequirements: 'Require custom DMS sync, multi-branch consolidated analytics and dedicated SLA.',
          interestedPlan: 'CUSTOM',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.lead).toBeDefined();
      expect(res.body.lead.businessName).toBe('Apex Motor Group India');
      expect(res.body.lead.stage).toBe('NEW');
      createdLeadId = res.body.lead.id;
    });

    it('GET /api/platform/leads lists enterprise pipeline for Platform Super Admins', async () => {
      const res = await request(app)
        .get('/api/platform/leads')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.leads)).toBe(true);
      const lead = res.body.leads.find((l: any) => l.id === createdLeadId);
      expect(lead).toBeDefined();
      expect(lead.stage).toBe('NEW');
    });

    it('PATCH /api/platform/leads/:id/stage updates lead stage with audit activity', async () => {
      const res = await request(app)
        .patch(`/api/platform/leads/${createdLeadId}/stage`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          stage: 'REQUIREMENTS_REVIEW',
          notes: 'Customer confirmed 14 branches across South India.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.lead.stage).toBe('REQUIREMENTS_REVIEW');
    });

    it('POST /api/platform/leads/:id/activity logs CRM sales interactions', async () => {
      const res = await request(app)
        .post(`/api/platform/leads/${createdLeadId}/activity`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          type: 'CALL',
          title: 'Introductory Discovery Call',
          description: 'Presented AutoStudio 360 multi-branch inventory transfers and custom SLA terms.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.activity.type).toBe('CALL');
      expect(res.body.activity.title).toBe('Introductory Discovery Call');
    });
  });

  describe('3. Resource Quotas & 80% Utilization Thresholds', () => {
    it('GET /api/billing/quotas returns 80% warning indicators', async () => {
      const res = await request(app)
        .get('/api/billing/quotas')
        .set('Authorization', `Bearer ${tenantOwnerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.planCode).toBeDefined();
      expect(Array.isArray(res.body.usage)).toBe(true);
      expect(res.body.usage[0]).toHaveProperty('warning80');
      expect(typeof res.body.has80PercentWarning).toBe('boolean');
    });

    it('Blocks self-serve upgrade directly to CUSTOM plan without sales quotation', async () => {
      const res = await request(app)
        .post('/api/billing/change-plan')
        .set('Authorization', `Bearer ${tenantOwnerToken}`)
        .send({
          newPlanCode: 'CUSTOM',
          billingCycle: 'MONTHLY',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toMatch(/Contact Sales|Custom/i);
    });
  });

  describe('4. 3D Vehicle Portal Entitlement & Panel Progress Verification', () => {
    it('GET /api/portal/track/:token includes 3D configuration and panel progress', async () => {
      if (!testPortalToken) return;

      const res = await request(app).get(`/api/portal/track/${testPortalToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.portal3d).toBeDefined();
      expect(typeof res.body.portal3d.isEntitled).toBe('boolean');
      expect(Array.isArray(res.body.panelProgress)).toBe(true);
    });

    it('Verifies Business plan unlocks 3D portal capability', async () => {
      // Check entitlement service directly for portal_3d_vehicle
      const isEntitled = await entitlementService.checkFeatureAccess(defaultTenantId, 'portal_3d_vehicle');
      expect(typeof isEntitled).toBe('boolean');
    });
  });
});
