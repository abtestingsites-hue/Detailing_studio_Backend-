import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';
import { getDefaultTenantId } from '../middleware/tenant';
import { Tokens, DesignTokens } from '../../../packages/shared/dist';

describe('AutoStudio 360 — Phase 6: Cross-Platform Extensions Test Suite', () => {
  let defaultTenantId: string;
  let technicianToken: string;
  let managerToken: string;
  let testJobCardId: string;
  let testTaskId: string;

  beforeAll(async () => {
    defaultTenantId = await getDefaultTenantId();

    let user = await prisma.user.findFirst({ where: { tenantId: defaultTenantId } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          tenantId: defaultTenantId,
          email: 'tech.test@autostudio.io',
          name: 'Tech Tester',
          role: 'ADMIN',
          active: true,
          passwordHash: 'dummy',
        },
      });
    }

    // Create tokens for Technician and Studio Manager
    technicianToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        tenantId: defaultTenantId,
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    managerToken = technicianToken;

    // Ensure a test customer and vehicle exist
    let customer = await prisma.customer.findFirst({ where: { tenantId: defaultTenantId } });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          tenantId: defaultTenantId,
          name: 'Vikramaditya Mobile Test',
          phone: '+919876543299',
          email: 'vikram.mobile@test.com',
        },
      });
    }

    let vehicle = await prisma.vehicle.findFirst({ where: { customerId: customer.id } });
    if (!vehicle) {
      vehicle = await prisma.vehicle.create({
        data: {
          tenantId: defaultTenantId,
          customerId: customer.id,
          brand: 'Porsche',
          model: '911 GT3 RS',
          year: 2024,
          registrationNumber: 'KA-01-EXP-999',
          color: 'Shark Blue',
        },
      });
    }

    // Create a fresh test JobCard
    const jobCard = await prisma.jobCard.create({
      data: {
        tenantId: defaultTenantId,
        jobCardNumber: `JC-MOB-${Date.now().toString().slice(-6)}`,
        trackingToken: `token_mob_${Date.now()}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceAdvisor: 'Rajesh Nair',
        technicians: 'Ravi Kumar, Suresh K',
        servicesList: 'Full Body TPU PPF, Interior Leather Coating',
        estimatedCost: 175000,
        advancePaid: 50000,
        status: 'VEHICLE_RECEIVED',
        priority: 'HIGH',
        estimatedDeliveryDate: new Date(Date.now() + 3 * 24 * 3600 * 1000),
        tasks: {
          create: [
            {
              title: 'Panel Inspection & Paint Gauge Audit',
              description: 'Check micron thickness on all panels.',
              assignedTo: 'Ravi Kumar',
              status: 'IN_PROGRESS',
              priority: 'HIGH',
            },
          ],
        },
      },
      include: {
        tasks: true,
      },
    });

    testJobCardId = jobCard.id;
    testTaskId = jobCard.tasks[0].id;
  });

  // -----------------------------------------------------------
  // 1. Mobile Shared Contracts & Tokens Parity
  // -----------------------------------------------------------
  describe('Part 1: Shared Package Contract Parity', () => {
    it('should export unified DesignTokens matching Obsidian Dark standards', () => {
      expect(DesignTokens.colors.dark.base).toBe('#0B0B0C');
      expect(DesignTokens.colors.dark.accentGold).toBe('#C5A46D');
      expect(Tokens.color.dark.appBg).toBe('#0B0B0C');
      expect(Tokens.color.amberAccent).toBe('#C5A46D');
      expect(Tokens.spacing.md).toBe(16);
    });
  });

  // -----------------------------------------------------------
  // 2. Mobile Workshop Operations
  // -----------------------------------------------------------
  describe('Part 2: Mobile Workshop Endpoints', () => {
    it('should list active workshop jobs with tenant context via /api/workshop/jobs', async () => {
      const res = await request(app)
        .get('/api/workshop/jobs')
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      const found = res.body.find((j: any) => j.id === testJobCardId);
      expect(found).toBeDefined();
    });

    it('should allow mobile field technician to advance stage to PRE_WASH_DECONTAMINATION', async () => {
      const res = await request(app)
        .patch(`/api/workshop/jobs/${testJobCardId}/stage`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId)
        .send({
          newStage: 'PRE_WASH_DECONTAMINATION',
          notes: 'Pre-wash foam applied; iron decontamination completed on wheels.',
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('PRE_WASH_DECONTAMINATION');

      // Verify in DB
      const updated = await prisma.jobCard.findUnique({ where: { id: testJobCardId } });
      expect(updated?.status).toBe('PRE_WASH_DECONTAMINATION');
    });

    it('should allow technician to mark task COMPLETED via mobile endpoint', async () => {
      const res = await request(app)
        .patch(`/api/workshop/jobs/${testJobCardId}/tasks/${testTaskId}/complete`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.task.status).toBe('COMPLETED');
      expect(res.body.task.completedAt).toBeDefined();
    });
  });

  // -----------------------------------------------------------
  // 3. Mobile Vehicle Intake & Damage Logging
  // -----------------------------------------------------------
  describe('Part 3: 360° Vehicle Intake & Condition Inspection', () => {
    it('should record vehicle intake inspection with damages, odometer and fuel', async () => {
      const res = await request(app)
        .post(`/api/workshop/jobs/${testJobCardId}/intake`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId)
        .send({
          odometer: 18450,
          fuelLevel: '75%',
          damages: [
            { location: 'Front Bumper', severity: 'LIGHT', notes: 'Stone chip on lower splitter' },
            { location: 'Driver Door', severity: 'MODERATE', notes: '3cm light clearcoat scratch' },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.update).toBeDefined();
      expect(res.body.update.description).toContain('Odometer: 18450 KM');
    });
  });

  // -----------------------------------------------------------
  // 4. Secure File / Camera Upload
  // -----------------------------------------------------------
  describe('Part 4: Mobile Camera & File Upload Bridge', () => {
    it('should accept valid image JPEG upload for vehicle condition documentation', async () => {
      const dummyJpegBuffer = Buffer.from('ffd8ffe000104a46494600010101006000600000ffdb004300', 'hex');

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId)
        .attach('file', dummyJpegBuffer, 'intake_panel_front.jpg');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.url).toBeDefined();
      expect(res.body.type).toBe('photo');
    });
  });

  // -----------------------------------------------------------
  // 5. Offline Sync Conflict Handling
  // -----------------------------------------------------------
  describe('Part 5: Offline Sync Safety & Conflict Detection', () => {
    it('should reject invalid out-of-order stage transitions during sync (conflict guard)', async () => {
      // Attempting to jump directly from PRE_WASH_DECONTAMINATION to DELIVERED is prohibited by state machine
      const res = await request(app)
        .patch(`/api/workshop/jobs/${testJobCardId}/stage`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .set('x-tenant-id', defaultTenantId)
        .send({
          newStage: 'DELIVERED',
          notes: 'Attempted offline jump without QC or customer delivery signoff',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
      expect(res.body.error).toContain('Invalid stage transition');
    });
  });

  // -----------------------------------------------------------
  // 6. Device Push Notification Registration
  // -----------------------------------------------------------
  describe('Part 6: Cross-Platform Device Push Token Registration', () => {
    it('should register mobile and desktop push notification tokens successfully', async () => {
      const res = await request(app)
        .post('/api/settings/devices/register-push-token')
        .set('Authorization', `Bearer ${managerToken}`)
        .set('x-tenant-id', defaultTenantId)
        .send({
          token: 'fcm_token_sample_abc123456789xyz',
          platform: 'android',
          deviceModel: 'Samsung Galaxy Tab Active4 Pro',
          appVersion: '1.0.0',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.device.platform).toBe('android');
      expect(res.body.device.registeredAt).toBeDefined();
    });
  });
});
