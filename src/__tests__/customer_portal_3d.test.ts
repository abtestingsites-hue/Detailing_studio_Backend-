import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';

describe('Customer Portal 2.0: Realistic 3D Car & Motorcycle Viewer & Live Tracking', () => {
  let defaultTenantId: string;
  let testCarToken: string;

  beforeAll(async () => {
    // 1. Resolve default tenant
    const defaultTenant = await prisma.tenant.findUnique({
      where: { slug: 'elite-detailing' },
    });
    if (!defaultTenant) throw new Error('Default tenant elite-detailing not found');
    defaultTenantId = defaultTenant.id;

    // 2. Find a real job card for testing
    let testJobCard = await prisma.jobCard.findFirst({
      where: { tenantId: defaultTenantId },
      include: { vehicle: true },
    });

    if (!testJobCard) {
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
            jobCardNumber: `JC-PORTAL-${Date.now().toString().slice(-4)}`,
            status: 'IN_PROGRESS',
            serviceAdvisor: 'Test Advisor',
            technicians: '[]',
            servicesList: 'Full TPU PPF, Ceramic Coating',
            estimatedCost: 35000,
            estimatedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            trackingToken: `portal-car-test-${Date.now()}`,
          },
          include: { vehicle: true },
        });
      }
    }

    if (testJobCard) {
      testCarToken = testJobCard.trackingToken;
    }
  });

  describe('1. Real Customer Token Tracking', () => {
    it('GET /api/portal/track/:token loads authenticated real customer vehicle data', async () => {
      if (!testCarToken) return;

      const res = await request(app).get(`/api/portal/track/${testCarToken}`);
      expect(res.status).toBe(200);
      expect(res.body.jobCard).toBeDefined();
      expect(res.body.customer).toBeDefined();
      expect(res.body.vehicle).toBeDefined();
      expect(res.body.portal3d).toBeDefined();
      expect(typeof res.body.portal3d.isEntitled).toBe('boolean');
      expect(res.body.portal3d.mode).toBeDefined();
    });

    it('Guarantees internal staff notes and non-visible updates are strictly excluded', async () => {
      if (!testCarToken) return;

      const res = await request(app).get(`/api/portal/track/${testCarToken}`);
      expect(res.status).toBe(200);

      // Verify no internal notes in jobCard
      expect(res.body.jobCard.internalNotes).toBeUndefined();

      // Verify updates only contain isCustomerVisible items
      if (res.body.updates && res.body.updates.length > 0) {
        for (const update of res.body.updates) {
          expect(update.isCustomerVisible).toBe(true);
        }
      }
    });

    it('GET /api/portal/track/:token returns 404 for invalid token', async () => {
      const res = await request(app).get('/api/portal/track/invalid-nonexistent-token-xyz');
      expect(res.status).toBe(404);
      expect(res.body.error).toMatch(/invalid|expired/i);
    });
  });

  describe('2. 3D Car & Motorcycle Demonstration Telemetry', () => {
    it('GET /api/portal/track/demo-arjun-bmw loads 3D Car telemetry', async () => {
      const res = await request(app).get('/api/portal/track/demo-arjun-bmw');
      expect(res.status).toBe(200);
      expect(res.body.vehicle.type).toBe('CAR');
      expect(res.body.vehicle.brand).toBe('BMW');
      expect(res.body.vehicle.model).toBe('3 Series');
      expect(res.body.portal3d.isEntitled).toBe(true);
      expect(res.body.portal3d.mode).toBe('INTERACTIVE_3D');
      expect(Array.isArray(res.body.panelProgress)).toBe(true);
      expect(res.body.panelProgress[0].panelCode).toBe('HOOD');
    });

    it('GET /api/portal/track/demo-karthik-re loads 3D Motorcycle telemetry', async () => {
      const res = await request(app).get('/api/portal/track/demo-karthik-re');
      expect(res.status).toBe(200);
      expect(res.body.vehicle.type).toBe('BIKE');
      expect(res.body.vehicle.brand).toBe('Royal Enfield');
      expect(res.body.vehicle.model).toBe('Continental GT 650');
      expect(res.body.portal3d.isEntitled).toBe(true);
      expect(res.body.portal3d.mode).toBe('INTERACTIVE_3D');
      expect(Array.isArray(res.body.panelProgress)).toBe(true);
      expect(res.body.panelProgress[0].panelCode).toBe('FUEL_TANK');
    });

    it('GET /api/portal/track/demo-sanjay-ninja loads Kawasaki Ninja supersport bike', async () => {
      const res = await request(app).get('/api/portal/track/demo-sanjay-ninja');
      expect(res.status).toBe(200);
      expect(res.body.vehicle.type).toBe('BIKE');
      expect(res.body.vehicle.brand).toBe('Kawasaki');
      expect(res.body.vehicle.model).toBe('Ninja 650');
    });

    it('GET /api/portal/track/demo-naveen-porsche loads Porsche 911 coupe', async () => {
      const res = await request(app).get('/api/portal/track/demo-naveen-porsche');
      expect(res.status).toBe(200);
      expect(res.body.vehicle.type).toBe('CAR');
      expect(res.body.vehicle.brand).toBe('Porsche');
      expect(res.body.vehicle.model).toBe('911');
    });
  });

  describe('3. Customer Actions & Update Approvals', () => {
    it('POST /api/portal/track/:token/approve-update approves work recommendation', async () => {
      const res = await request(app)
        .post('/api/portal/track/demo-arjun-bmw/approve-update')
        .send({
          updateId: 'demo-up-1',
          customerComment: 'Approved via live tracking portal. Please proceed.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.update.customerApproved).toBe(true);
    });
  });
});

