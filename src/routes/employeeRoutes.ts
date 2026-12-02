import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { requireStaffQuota } from '../middleware/entitlement';
import { authenticateToken, requirePermission, requireBranchAccess } from '../middleware/auth';
import { HrmsService } from '../services/HrmsService';

const router = Router();
router.use(authenticateToken);
router.use(requireBranchAccess);

// ==========================================
// 1. DASHBOARD & STATS
// ==========================================
router.get('/dashboard/stats', requirePermission('employees.view', 'hrms.attendance.view', 'dashboard.hr.view'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { branchId } = req.query;
    const stats = await HrmsService.getDashboardStats(tenantId, branchId ? String(branchId) : undefined);
    return res.json({ success: true, ...stats });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 2. EMPLOYEE DIRECTORY & CRUD
// ==========================================

// Support both root `/` and `/employees` alias
const getEmployeesHandler = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { department, role, search, branchId, status } = req.query;

    const employees = await HrmsService.listEmployees(tenantId, {
      department: department ? String(department) : undefined,
      role: role ? String(role) : undefined,
      branchId: branchId ? String(branchId) : undefined,
      status: status ? String(status) : undefined,
      search: search ? String(search) : undefined
    });

    return res.json(employees);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

router.get('/', requirePermission('employees.view', 'hrms.attendance.view'), getEmployeesHandler);
router.get('/employees', requirePermission('employees.view', 'hrms.attendance.view'), getEmployeesHandler);

// Single Employee Full Profile (11 tabs)
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const employee = await HrmsService.getEmployeeById(tenantId, req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, error: 'Employee profile not found' });
    }
    return res.json({ success: true, employee });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Create Employee
const createEmployeeHandler = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { name, email, phone } = req.body;
    if (!name || !email || !phone) {
      return res.status(400).json({ error: 'Name, email, and phone are mandatory.' });
    }

    const employee = await HrmsService.createEmployee(tenantId, req.body);
    return res.status(201).json(employee);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

router.post('/', requireStaffQuota(), createEmployeeHandler);
router.post('/employees', requireStaffQuota(), createEmployeeHandler);

// Update Employee
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const updated = await HrmsService.updateEmployee(tenantId, req.params.id, req.body);
    return res.json({ success: true, employee: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Update Status (Active, Suspended, Notice, Exited)
router.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, active } = req.body;
    const updated = await prisma.employee.update({
      where: { id: req.params.id },
      data: {
        ...(status ? { employmentStatus: status } : {}),
        ...(active !== undefined ? { active: Boolean(active) } : {})
      }
    });
    return res.json({ success: true, employee: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 3. ATTENDANCE MANAGEMENT
// ==========================================

router.get('/attendance/daily', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const queryDate = req.query.date ? new Date(String(req.query.date)) : new Date();
    queryDate.setHours(0, 0, 0, 0);

    const attendances = await prisma.attendance.findMany({
      where: {
        tenantId,
        date: queryDate
      },
      include: {
        employee: {
          select: { id: true, name: true, employeeCode: true, department: true, designation: true, avatar: true }
        }
      },
      orderBy: { employee: { name: 'asc' } }
    });

    return res.json({ success: true, date: queryDate.toISOString(), attendances });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/attendance/record', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { employeeId, date, status, checkIn, checkOut, workingHours, overtimeHours, method, notes } = req.body;

    if (!employeeId) {
      return res.status(400).json({ success: false, error: 'Employee ID is required' });
    }

    const record = await HrmsService.recordAttendance(tenantId, {
      employeeId,
      date: date || new Date(),
      status: status || 'PRESENT',
      checkIn,
      checkOut,
      workingHours,
      overtimeHours,
      method,
      notes
    });

    return res.json({ success: true, record });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 4. LEAVE MANAGEMENT
// ==========================================

router.get('/leaves/types', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    await HrmsService.ensureDefaultLeaveTypes(tenantId);
    const leaveTypes = await prisma.leaveType.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' }
    });
    return res.json({ success: true, leaveTypes });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/leaves/requests', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { status, employeeId } = req.query;

    const where: any = { tenantId };
    if (status) where.status = String(status);
    if (employeeId) where.employeeId = String(employeeId);

    const requests = await prisma.leaveRequest.findMany({
      where,
      include: {
        employee: { select: { id: true, name: true, employeeCode: true, department: true, designation: true } },
        leaveType: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return res.json({ success: true, requests });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/leaves/apply', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { employeeId, leaveTypeId, startDate, endDate, daysCount, reason } = req.body;

    if (!employeeId || !leaveTypeId || !startDate || !endDate || !daysCount) {
      return res.status(400).json({ success: false, error: 'Missing required leave details' });
    }

    const leave = await HrmsService.applyLeave(tenantId, {
      employeeId,
      leaveTypeId,
      startDate,
      endDate,
      daysCount: Number(daysCount),
      reason: reason || 'Personal Leave'
    });

    return res.status(201).json({ success: true, leave });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/leaves/:id/approve', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approverId = req.user?.id || 'admin-approver';
    const approved = await HrmsService.updateLeaveStatus(tenantId, req.params.id, 'APPROVED', approverId, req.body.comments);
    return res.json({ success: true, leave: approved });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/leaves/:id/reject', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approverId = req.user?.id || 'admin-approver';
    const rejected = await HrmsService.updateLeaveStatus(tenantId, req.params.id, 'REJECTED', approverId, req.body.reason || 'Operational requirements');
    return res.json({ success: true, leave: rejected });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 5. PAYROLL PROCESSING
// ==========================================

router.get('/payroll/runs', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const runs = await prisma.payrollRun.findMany({
      where: { tenantId },
      include: {
        items: {
          include: {
            employee: { select: { id: true, name: true, employeeCode: true, designation: true } }
          }
        }
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }]
    });

    return res.json({
      success: true,
      runs: runs.map(r => ({
        ...r,
        totalGross: Number(r.totalGross),
        totalDeductions: Number(r.totalDeductions),
        totalNet: Number(r.totalNet),
        items: r.items.map(it => ({
          ...it,
          basicSalary: Number(it.basicSalary),
          hra: Number(it.hra),
          allowances: Number(it.allowances),
          incentives: Number(it.incentives),
          overtimePay: Number(it.overtimePay),
          grossSalary: Number(it.grossSalary),
          pfDeduction: Number(it.pfDeduction),
          esiDeduction: Number(it.esiDeduction),
          ptDeduction: Number(it.ptDeduction),
          tdsDeduction: Number(it.tdsDeduction),
          totalDeductions: Number(it.totalDeductions),
          netSalary: Number(it.netSalary)
        }))
      }))
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/payroll/generate', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const now = new Date();
    const month = req.body.month ? Number(req.body.month) : now.getMonth() + 1;
    const year = req.body.year ? Number(req.body.year) : now.getFullYear();

    const run = await HrmsService.generatePayroll(tenantId, month, year);
    return res.status(201).json({
      success: true,
      run: {
        ...run,
        totalGross: Number(run.totalGross),
        totalDeductions: Number(run.totalDeductions),
        totalNet: Number(run.totalNet)
      }
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/payroll/runs/:id/approve', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approved = await prisma.payrollRun.update({
      where: { id: req.params.id },
      data: {
        status: 'APPROVED',
        approvedBy: req.user?.name || 'Studio Owner',
        approvedAt: new Date()
      }
    });
    return res.json({ success: true, payrollRun: approved });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 6. TECHNICIAN SKILLS & DOCUMENTS
// ==========================================

router.get('/skills/matrix', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const technicians = await prisma.employee.findMany({
      where: { tenantId, role: 'TECHNICIAN' },
      include: { skills: true }
    });

    return res.json({ success: true, technicians });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/:id/skills', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { skillName, proficiencyLevel, certified, certifyingBody } = req.body;

    const skill = await prisma.technicianSkill.create({
      data: {
        tenantId,
        employeeId: req.params.id,
        skillName,
        proficiencyLevel: Number(proficiencyLevel) || 3,
        certified: Boolean(certified),
        certifyingBody: certifyingBody || null,
        certifiedAt: certified ? new Date() : null
      }
    });

    return res.status(201).json({ success: true, skill });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/:id/documents', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { category, title, fileUrl, fileSize, expiryDate } = req.body;

    const document = await prisma.employeeDocument.create({
      data: {
        tenantId,
        employeeId: req.params.id,
        category: category || 'ID_PROOF',
        title: title || 'Identity Document',
        fileUrl,
        fileSize: fileSize || '1.2 MB',
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        verified: true,
        verifiedBy: req.user?.name || 'Studio Admin'
      }
    });

    return res.status(201).json({ success: true, document });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
