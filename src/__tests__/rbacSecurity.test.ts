import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app';
import { prisma } from '../prisma';
import { ensureRbacSeeded } from '../services/rbacCatalog';
import { getDefaultTenantId } from '../middleware/tenant';

describe('Enterprise Hierarchical RBAC & Security Acceptance Tests', () => {
  let tenantId: string;
  let otherTenantId: string;
  let superAdminToken: string;
  let studioAdminToken: string;

  const createdUserIds: string[] = [];

  async function createTestUserWithRole(email: string, roleName: string, password = 'TestUser@123') {
    const role = await prisma.role.findFirst({ where: { tenantId, name: roleName } });
    if (!role) throw new Error(`Role ${roleName} not found`);
    const passwordHash = await bcrypt.hash(password, 10);

    await prisma.user.deleteMany({ where: { tenantId, email } });
    const user = await prisma.user.create({
      data: {
        tenantId,
        email,
        username: email.split('@')[0],
        passwordHash,
        name: `Test ${roleName}`,
        role: role.name,
        hierarchyLevel: role.hierarchyLevel,
        department: role.department,
        active: true,
        accountStatus: 'ACTIVE',
      },
    });
    await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    createdUserIds.push(user.id);

    const loginRes = await request(app).post('/api/auth/login').send({ email, password });
    expect(loginRes.status).toBe(200);
    return { user, token: loginRes.body.token, profile: loginRes.body.user };
  }

  beforeAll(async () => {
    tenantId = await getDefaultTenantId();
    await ensureRbacSeeded(tenantId);

    // Ensure Super Admin & Studio Admin tokens
    const saRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'platform.superadmin@autostudio360.com', password: 'password123' });
    if (saRes.status === 200) {
      superAdminToken = saRes.body.token;
    } else {
      const sa = await createTestUserWithRole('rbac.superadmin@test.local', 'PLATFORM_SUPER_ADMIN');
      superAdminToken = sa.token;
    }

    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@autostudio360.com', password: 'admin123' });
    if (adminRes.status === 200) {
      studioAdminToken = adminRes.body.token;
    } else {
      const st = await createTestUserWithRole('rbac.studioadmin@test.local', 'STUDIO_ADMIN');
      studioAdminToken = st.token;
    }

    // Create a second tenant for Test 8 (Tenant Isolation)
    const existingOther = await prisma.tenant.findUnique({ where: { slug: 'rbac-other-studio' } });
    if (existingOther) {
      otherTenantId = existingOther.id;
    } else {
      const other = await prisma.tenant.create({
        data: {
          name: 'Other Detailing Studio',
          slug: 'rbac-other-studio',
          code: 'OTHER-01',
          status: 'ACTIVE',
        },
      });
      otherTenantId = other.id;
    }
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.userPermissionOverride.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.userRole.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('TEST 1 — ACCOUNTANT: sees finance modules, denied HR & Payroll APIs (403)', async () => {
    const { token, profile } = await createTestUserWithRole('rbac.accountant@test.local', 'ACCOUNTANT');
    expect(profile.allowedModules).toContain('billing');
    expect(profile.allowedModules).toContain('finance');
    expect(profile.allowedModules).not.toContain('hrms');
    expect(profile.allowedModules).not.toContain('employees');

    const finRes = await request(app)
      .get('/api/finance/invoices')
      .set('Authorization', `Bearer ${token}`);
    expect(finRes.status).toBe(200);

    const hrRes = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${token}`);
    expect(hrRes.status).toBe(403);
  });

  it('TEST 2 — HR MANAGER: sees HR modules, denied Finance APIs (403)', async () => {
    const { token, profile } = await createTestUserWithRole('rbac.hrmanager@test.local', 'HR_MANAGER');
    expect(profile.allowedModules).toContain('employees');
    expect(profile.allowedModules).toContain('hrms');
    expect(profile.allowedModules).not.toContain('finance');
    expect(profile.allowedModules).not.toContain('billing');

    const hrRes = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${token}`);
    expect(hrRes.status).toBe(200);

    const finRes = await request(app)
      .get('/api/finance/invoices')
      .set('Authorization', `Bearer ${token}`);
    expect(finRes.status).toBe(403);
  });

  it('TEST 3 — POS OPERATOR: accesses POS & Quotations, denied settings & unauthorized invoice conversion (403)', async () => {
    const { token, profile } = await createTestUserWithRole('rbac.pos@test.local', 'POS_OPERATOR');
    expect(profile.allowedModules).toContain('pos');
    expect(profile.allowedModules).toContain('quotations');
    expect(profile.allowedModules).not.toContain('settings');

    const prodRes = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${token}`);
    expect(prodRes.status).toBe(200);

    const settingsRes = await request(app)
      .put('/api/settings/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ companyName: 'Hacked' });
    expect(settingsRes.status).toBe(403);

    const convertRes = await request(app)
      .post('/api/quotations/quotations/fake-id/convert-to-invoice')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(convertRes.status).toBe(403);
  });

  it('TEST 4 — INVENTORY MANAGER: accesses Inventory, denied Finance & HR APIs (403)', async () => {
    const { token, profile } = await createTestUserWithRole('rbac.inv@test.local', 'INVENTORY_MANAGER');
    expect(profile.allowedModules).toContain('inventory');
    expect(profile.allowedModules).toContain('products');
    expect(profile.allowedModules).not.toContain('hrms');
    expect(profile.allowedModules).not.toContain('finance');

    const invRes = await request(app)
      .get('/api/inventory/products')
      .set('Authorization', `Bearer ${token}`);
    expect(invRes.status).toBe(200);

    const hrRes = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${token}`);
    expect(hrRes.status).toBe(403);

    const finRes = await request(app)
      .get('/api/finance/metrics')
      .set('Authorization', `Bearer ${token}`);
    expect(finRes.status).toBe(403);
  });

  it('TEST 5 — STUDIO ADMIN: cannot assign platform permissions or promote to Super Admin (403)', async () => {
    const saRole = await prisma.role.findFirst({ where: { tenantId, name: 'PLATFORM_SUPER_ADMIN' } });
    expect(saRole).toBeTruthy();

    const res = await request(app)
      .post('/api/access-control/users')
      .set('Authorization', `Bearer ${studioAdminToken}`)
      .send({
        name: 'Illegal Super Admin',
        email: 'illegal.sa@test.local',
        roleId: saRole!.id,
      });
    expect(res.status).toBe(403);
  });

  it('TEST 6 — SUPER ADMIN: has global access to platform & access-control APIs', async () => {
    const res = await request(app)
      .get('/api/access-control/users')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.users)).toBe(true);
  });

  it('TEST 7 — CROSS-DEVICE REVOCATION: revoking sessions on Device A immediately invalidates Device B', async () => {
    const { user, token: deviceBToken } = await createTestUserWithRole('rbac.multidevice@test.local', 'POS_OPERATOR');

    // Device B works before revocation
    const okRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${deviceBToken}`);
    expect(okRes.status).toBe(200);

    // Admin revokes sessions from Device A
    const revokeRes = await request(app)
      .post(`/api/access-control/users/${user.id}/revoke-sessions`)
      .set('Authorization', `Bearer ${studioAdminToken}`);
    expect(revokeRes.status).toBe(200);

    // Device B is immediately rejected (401 SESSION_REVOKED)
    const deniedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${deviceBToken}`);
    expect(deniedRes.status).toBe(401);
  });

  it('TEST 8 — TENANT ISOLATION: non-SuperAdmin cannot access another tenant workspace (403)', async () => {
    const { token } = await createTestUserWithRole('rbac.tenantcheck@test.local', 'ACCOUNTANT');

    const res = await request(app)
      .get('/api/finance/invoices')
      .set('Authorization', `Bearer ${token}`)
      .set('x-tenant-id', otherTenantId);
    expect(res.status).toBe(403);
  });
});
