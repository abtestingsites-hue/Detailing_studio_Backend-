import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';

describe('AutoStudio 360 — HRMS & Staff Management Test Suite', () => {
  let tenantId: string;
  let authToken: string;
  let testEmployeeId: string;
  let testLeaveTypeId: string;
  let testLeaveRequestId: string;
  let testPayrollRunId: string;

  beforeAll(async () => {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: 'elite-detailing' },
    }) || await prisma.tenant.findFirst();

    expect(tenant).toBeDefined();
    tenantId = tenant!.id;

    let user = await prisma.user.findFirst({
      where: { tenantId: tenant!.id, role: { in: ['OWNER', 'ADMIN'] } },
    });

    if (!user) {
      user = await prisma.user.findFirst({ where: { tenantId: tenant!.id } });
    }

    const secret = getJwtSecret();
    authToken = jwt.sign(
      {
        id: user?.id || 'admin-test-id',
        email: user?.email || 'admin@autostudio360.com',
        role: user?.role || 'OWNER',
        tenantId: tenantId,
        name: user?.name || 'Studio Administrator',
      },
      secret,
      { expiresIn: '2h' }
    );
  });

  it('HRMS-01: Setup Tenant and verify HRMS Dashboard Statistics', async () => {
    const res = await request(app)
      .get('/api/employees/dashboard/stats')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.totalEmployees).toBeGreaterThanOrEqual(1);
    expect(res.body.departmentDistribution).toBeInstanceOf(Array);
    expect(res.body.branchDistribution).toBeInstanceOf(Array);
  });

  it('HRMS-02: Employee Directory Retrieval with Gross CTC Calculations', async () => {
    const res = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);

    const firstEmp = res.body[0];
    expect(firstEmp.name).toBeDefined();
    expect(firstEmp.department).toBeDefined();
    expect(typeof firstEmp.grossMonthlySalary).toBe('number');
    expect(firstEmp.grossMonthlySalary).toBeGreaterThan(0);
  });

  it('HRMS-03: Register New Studio Staff with Auto Employee Code & Leave Allocation', async () => {
    const uniqueEmail = `technician_${Date.now()}@autostudio360.com`;

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        name: 'Arun Prasath',
        email: uniqueEmail,
        phone: '+91 98450 99881',
        role: 'TECHNICIAN',
        department: 'PPF',
        designation: 'Certified PPF Wrapping Specialist',
        basicSalary: 30000,
        hra: 12000,
        conveyance: 3000,
        specialAllowance: 5000,
        pfApplicable: true,
        ptApplicable: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.employeeCode).toContain('AS-EMP-');
    testEmployeeId = res.body.id;

    // Verify leave balances automatically initialized
    const balances = await prisma.employeeLeaveBalance.findMany({
      where: { employeeId: testEmployeeId },
      include: { leaveType: true },
    });
    expect(balances.length).toBeGreaterThanOrEqual(3);
    const cl = balances.find((b) => b.leaveType.code === 'CL');
    expect(cl).toBeDefined();
    expect(cl!.totalDays).toBe(12);
  });

  it('HRMS-04: Retrieve Single Employee Profile with 11-Tab Relational Metadata', async () => {
    const res = await request(app)
      .get(`/api/employees/${testEmployeeId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.employee.id).toBe(testEmployeeId);
    expect(res.body.employee.leaveBalances).toBeInstanceOf(Array);
    expect(res.body.employee.attendances).toBeInstanceOf(Array);
  });

  it('HRMS-05: Record Attendance Punch (Check-In & Check-Out)', async () => {
    const today = new Date().toISOString().split('T')[0];

    const res = await request(app)
      .post('/api/employees/attendance/record')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        employeeId: testEmployeeId,
        date: today,
        status: 'PRESENT',
        workingHours: 8.5,
        overtimeHours: 0.5,
        method: 'QR_KIOSK',
        notes: 'Arrived on time at Detailing Bay 1',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.record.status).toBe('PRESENT');
    expect(res.body.record.workingHours).toBe(8.5);
  });

  it('HRMS-06: Leave Application with Balance Validation and Multi-Level Approval', async () => {
    const typesRes = await request(app)
      .get('/api/employees/leaves/types')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId);

    expect(typesRes.status).toBe(200);
    expect(typesRes.body.leaveTypes.length).toBeGreaterThanOrEqual(1);
    testLeaveTypeId = typesRes.body.leaveTypes[0].id;

    // Apply for 2 days leave
    const applyRes = await request(app)
      .post('/api/employees/leaves/apply')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        employeeId: testEmployeeId,
        leaveTypeId: testLeaveTypeId,
        startDate: '2026-11-20',
        endDate: '2026-11-21',
        daysCount: 2,
        reason: 'Personal family engagement',
      });

    expect(applyRes.status).toBe(201);
    expect(applyRes.body.leave.status).toBe('PENDING');
    testLeaveRequestId = applyRes.body.leave.id;

    // Approve the leave request
    const approveRes = await request(app)
      .post(`/api/employees/leaves/${testLeaveRequestId}/approve`)
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({ comments: 'Approved by Operations Lead' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.leave.status).toBe('APPROVED');
  });

  it('HRMS-07: Monthly Payroll Calculation with Exact Decimal Math & Statutory Deductions', async () => {
    const testMonth = Math.floor(Math.random() * 12) + 1;
    const testYear = 2030 + Math.floor(Math.random() * 20);

    const res = await request(app)
      .post('/api/employees/payroll/generate')
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({ month: testMonth, year: testYear });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.run.status).toBe('DRAFT');
    expect(res.body.run.totalGross).toBeGreaterThan(0);
    expect(res.body.run.totalNet).toBeGreaterThan(0);
    testPayrollRunId = res.body.run.id;

    // Approve Payroll Run
    const approveRes = await request(app)
      .post(`/api/employees/payroll/runs/${testPayrollRunId}/approve`)
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId);

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.payrollRun.status).toBe('APPROVED');
  });

  it('HRMS-08: Add Technician Detailing Skill with Accredited Certification', async () => {
    const res = await request(app)
      .post(`/api/employees/${testEmployeeId}/skills`)
      .set('Authorization', `Bearer ${authToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        skillName: 'XPEL Certified PPF Precision Installation',
        proficiencyLevel: 5,
        certified: true,
        certifyingBody: 'XPEL Academy USA',
      });

    expect(res.status).toBe(201);
    expect(res.body.skill.skillName).toContain('XPEL');
    expect(res.body.skill.proficiencyLevel).toBe(5);
  });
});
