import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';
import bcrypt from 'bcryptjs';

describe('AutoStudio 360 — Phase 1: Multi-Tenant Security & Isolation Test Suite', () => {
  let tenantA: any;
  let tenantB: any;
  let userA: any;
  let userB: any;
  let tokenA: string;
  let tokenB: string;
  let customerA: any;
  let customerB: any;

  beforeAll(async () => {
    // 1. Create Tenant A
    tenantA = await prisma.tenant.upsert({
      where: { slug: 'tenant-a-test' },
      update: {},
      create: {
        name: 'Apex Detailing Studio (Tenant A)',
        slug: 'tenant-a-test',
        code: 'APEX-A',
        status: 'ACTIVE'
      }
    });

    // 2. Create Tenant B
    tenantB = await prisma.tenant.upsert({
      where: { slug: 'tenant-b-test' },
      update: {},
      create: {
        name: 'Vertex Custom Studio (Tenant B)',
        slug: 'tenant-b-test',
        code: 'VERTEX-B',
        status: 'ACTIVE'
      }
    });

    const secret = getJwtSecret();
    const pwHash = await bcrypt.hash('secret123', 10);

    // 3. Create User in Tenant A
    userA = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenantA.id, email: 'usera@apex.com' } },
      update: {},
      create: {
        tenantId: tenantA.id,
        email: 'usera@apex.com',
        name: 'Agent A',
        passwordHash: pwHash,
        role: 'OWNER'
      }
    });

    tokenA = jwt.sign(
      { id: userA.id, email: userA.email, role: userA.role, tenantId: tenantA.id, name: userA.name },
      secret,
      { expiresIn: '1h' }
    );

    // 4. Create User in Tenant B
    userB = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenantB.id, email: 'userb@vertex.com' } },
      update: {},
      create: {
        tenantId: tenantB.id,
        email: 'userb@vertex.com',
        name: 'Agent B',
        passwordHash: pwHash,
        role: 'OWNER'
      }
    });

    tokenB = jwt.sign(
      { id: userB.id, email: userB.email, role: userB.role, tenantId: tenantB.id, name: userB.name },
      secret,
      { expiresIn: '1h' }
    );

    // 5. Create Customer in Tenant A
    customerA = await prisma.customer.upsert({
      where: { tenantId_phone: { tenantId: tenantA.id, phone: '+91 99999 11111' } },
      update: {},
      create: {
        tenantId: tenantA.id,
        name: 'VIP Client A',
        phone: '+91 99999 11111',
        customerType: 'VIP'
      }
    });

    // 6. Create Customer in Tenant B (Note: Same phone number in Tenant B to test tenant-scoped uniqueness!)
    customerB = await prisma.customer.upsert({
      where: { tenantId_phone: { tenantId: tenantB.id, phone: '+91 99999 11111' } },
      update: {},
      create: {
        tenantId: tenantB.id,
        name: 'VIP Client B',
        phone: '+91 99999 11111',
        customerType: 'VIP'
      }
    });
  });

  afterAll(async () => {
    // Clean up test tenants
    await prisma.customer.deleteMany({ where: { tenantId: { in: [tenantA.id, tenantB.id] } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: [tenantA.id, tenantB.id] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantA.id, tenantB.id] } } });
  });

  it('TEST-SEC-01: Tenant-Scoped Uniqueness allows identical customer phones in different tenants', async () => {
    expect(customerA.phone).toBe(customerB.phone);
    expect(customerA.tenantId).not.toBe(customerB.tenantId);
    expect(customerA.id).not.toBe(customerB.id);
  });

  it('TEST-SEC-02: Tenant A cannot query Tenant B records via headers or context', async () => {
    // User A attempts to read customers with User A's token
    const resA = await request(app)
      .get('/api/crm/customers')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(resA.status).toBe(200);
    const customerIds = resA.body.map((c: any) => c.id);
    expect(customerIds).toContain(customerA.id);
    expect(customerIds).not.toContain(customerB.id); // Strictest isolation!
  });

  it('TEST-SEC-03: Cross-tenant spoofing attempt via x-tenant-id header is rejected', async () => {
    // User A attempts to spoof Tenant B by supplying x-tenant-id header
    const resSpoof = await request(app)
      .get('/api/crm/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('x-tenant-id', tenantB.id);

    expect(resSpoof.status).toBe(403);
    expect(resSpoof.body.error.code).toBe('CROSS_TENANT_FORBIDDEN');
  });

  it('TEST-SEC-04: Negative Test: Accessing protected endpoint without Bearer token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('TEST-SEC-05: Negative Test: Forged or invalid JWT token is rejected', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer forged.invalid.token');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('TEST-SEC-06: File Upload Security: Dangerous extensions are rejected by policy', async () => {
    // Attempt uploading a dangerous executable script
    const res = await request(app)
      .post('/api/upload')
      .attach('file', Buffer.from('echo "malicious payload"'), 'exploit.sh');

    // Supertest/Multer with fileFilter error returns 500
    expect(res.status).toBe(500);
  });

  it('TEST-SEC-07: File Upload Security: Valid vehicle images are accepted with randomized filenames', async () => {
    // 1x1 transparent PNG buffer
    const pngBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

    const res = await request(app)
      .post('/api/upload')
      .attach('file', pngBuffer, { filename: 'dashboard-photo.png', contentType: 'image/png' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.url).toMatch(/^\/uploads\/media-\d+-[a-f0-9]+\.png$/);
    expect(res.body.filename).not.toBe('dashboard-photo.png'); // Sanitized!
  });

  it('TEST-SEC-08: Public Tracking Portal strictly hides isCustomerVisible=false internal updates', async () => {
    // Create a job card with both a public and private update
    const defaultTenant = await prisma.tenant.findUnique({ where: { slug: 'elite-detailing' } });
    const customer = await prisma.customer.findFirst({ where: { tenantId: defaultTenant!.id } });
    const vehicle = await prisma.vehicle.findFirst({ where: { tenantId: defaultTenant!.id } });

    const jobCard = await prisma.jobCard.create({
      data: {
        tenantId: defaultTenant!.id,
        jobCardNumber: `JC-TEST-${Date.now()}`,
        trackingToken: `test-token-${Date.now()}`,
        customerId: customer!.id,
        vehicleId: vehicle!.id,
        serviceAdvisor: 'Test Advisor',
        technicians: 'Tech 1',
        estimatedCost: 15000,
        servicesList: 'Ceramic Coating',
        estimatedDeliveryDate: new Date(Date.now() + 86400000),
        projectUpdates: {
          create: [
            {
              stage: 'Preparation',
              title: 'Customer Visible Photo',
              description: 'Visible to client',
              mediaFiles: '[]',
              uploadedBy: 'Bay 1',
              isCustomerVisible: true
            },
            {
              stage: 'Internal Note',
              title: 'Technician Internal Cost Deliberation',
              description: 'INTERNAL ONLY: Material cost margin breakdown',
              mediaFiles: '[]',
              uploadedBy: 'Bay 1',
              isCustomerVisible: false // STRICT INTERNAL BOUNDARY
            }
          ]
        }
      }
    });

    const res = await request(app).get(`/api/portal/track/${jobCard.trackingToken}`);
    expect(res.status).toBe(200);
    expect(res.body.updates.length).toBe(1);
    expect(res.body.updates[0].title).toBe('Customer Visible Photo');

    // Clean up
    await prisma.projectUpdate.deleteMany({ where: { jobCardId: jobCard.id } });
    await prisma.jobCard.delete({ where: { id: jobCard.id } });
  });

  it('TEST-SEC-09: Invalid or non-existent tracking tokens return 404', async () => {
    const res = await request(app).get('/api/portal/track/non-existent-token-xyz-123');
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('invalid or has expired');
  });

});

