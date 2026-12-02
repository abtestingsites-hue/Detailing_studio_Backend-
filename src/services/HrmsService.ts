import { PrismaClient, Prisma } from '@prisma/client';
import { prisma } from '../prisma';

export class HrmsService {
  /**
   * Helper to ensure default leave types exist for a tenant
   */
  static async ensureDefaultLeaveTypes(tenantId: string) {
    const existing = await prisma.leaveType.findMany({ where: { tenantId } });
    if (existing.length === 0) {
      await prisma.leaveType.createMany({
        data: [
          { tenantId, code: 'CL', name: 'Casual Leave', daysAllowed: 12, isPaid: true, carryForward: false },
          { tenantId, code: 'SL', name: 'Sick Leave', daysAllowed: 12, isPaid: true, carryForward: false },
          { tenantId, code: 'EL', name: 'Earned / Privilege Leave', daysAllowed: 15, isPaid: true, carryForward: true },
          { tenantId, code: 'CO', name: 'Compensatory Off', daysAllowed: 6, isPaid: true, carryForward: false },
          { tenantId, code: 'UNPAID', name: 'Unpaid / LOP Leave', daysAllowed: 30, isPaid: false, carryForward: false },
        ]
      });
    }
  }

  /**
   * Ensure default branch link and employee code for existing legacy employees
   */
  static async sanitizeLegacyEmployees(tenantId: string) {
    const employees = await prisma.employee.findMany({ where: { tenantId } });
    const defaultBranch = await prisma.branch.findFirst({ where: { tenantId } });

    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      const updates: any = {};
      if (!emp.employeeCode) {
        updates.employeeCode = `AS-EMP-${101 + i}`;
      }
      if (!emp.branchId && defaultBranch) {
        updates.branchId = defaultBranch.id;
      }
      if (Object.keys(updates).length > 0) {
        await prisma.employee.update({
          where: { id: emp.id },
          data: updates
        });
      }

      // Ensure leave balances
      await this.ensureEmployeeLeaveBalances(tenantId, emp.id);
    }
  }

  /**
   * Initialize leave balances for an employee for the current calendar year
   */
  static async ensureEmployeeLeaveBalances(tenantId: string, employeeId: string, year = new Date().getFullYear()) {
    await this.ensureDefaultLeaveTypes(tenantId);
    const leaveTypes = await prisma.leaveType.findMany({ where: { tenantId } });

    for (const lt of leaveTypes) {
      const existing = await prisma.employeeLeaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId,
            leaveTypeId: lt.id,
            year
          }
        }
      });

      if (!existing) {
        await prisma.employeeLeaveBalance.create({
          data: {
            tenantId,
            employeeId,
            leaveTypeId: lt.id,
            year,
            totalDays: lt.daysAllowed,
            usedDays: 0,
            pendingDays: 0
          }
        });
      }
    }
  }

  /**
   * HRMS Dashboard Aggregations
   */
  static async getDashboardStats(tenantId: string, branchId?: string) {
    await this.sanitizeLegacyEmployees(tenantId);

    const whereEmployee: any = { tenantId };
    if (branchId) whereEmployee.branchId = branchId;

    const totalEmployees = await prisma.employee.count({ where: whereEmployee });
    const activeEmployees = await prisma.employee.count({ where: { ...whereEmployee, active: true } });

    // Today's Date normalized
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayAttendances = await prisma.attendance.findMany({
      where: {
        tenantId,
        date: today,
        ...(branchId ? { employee: { branchId } } : {})
      }
    });

    const presentToday = todayAttendances.filter(a => a.status === 'PRESENT' || a.status === 'LATE').length;
    const halfDayToday = todayAttendances.filter(a => a.status === 'HALF_DAY').length;
    const onLeaveToday = todayAttendances.filter(a => a.status === 'ON_LEAVE').length;
    const absentToday = Math.max(0, activeEmployees - (presentToday + halfDayToday + onLeaveToday));

    const pendingLeaves = await prisma.leaveRequest.count({
      where: {
        tenantId,
        status: 'PENDING',
        ...(branchId ? { employee: { branchId } } : {})
      }
    });

    // Payroll info for current month
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();

    const currentPayroll = await prisma.payrollRun.findUnique({
      where: {
        tenantId_month_year: {
          tenantId,
          month: currentMonth,
          year: currentYear
        }
      }
    });

    // Department Distribution
    const employees = await prisma.employee.findMany({
      where: whereEmployee,
      select: { department: true, basicSalary: true, branchId: true }
    });

    const deptMap: Record<string, number> = {};
    for (const e of employees) {
      deptMap[e.department] = (deptMap[e.department] || 0) + 1;
    }

    const departmentDistribution = Object.entries(deptMap).map(([name, count]) => ({
      name,
      count
    }));

    // Branch Distribution
    const branches = await prisma.branch.findMany({ where: { tenantId } });
    const branchMap: Record<string, number> = {};
    for (const e of employees) {
      const bName = branches.find(b => b.id === e.branchId)?.name || 'Headquarters / Main Bay';
      branchMap[bName] = (branchMap[bName] || 0) + 1;
    }

    const branchDistribution = Object.entries(branchMap).map(([name, count]) => ({
      name,
      count
    }));

    // Upcoming Document & Insurance Expiries (next 30 days)
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 86400000);
    const expiringDocuments = await prisma.employeeDocument.count({
      where: {
        tenantId,
        expiryDate: {
          gte: today,
          lte: thirtyDaysFromNow
        }
      }
    });

    const expiringInsurances = await prisma.employeeInsurance.count({
      where: {
        tenantId,
        validTill: {
          gte: today,
          lte: thirtyDaysFromNow
        }
      }
    });

    return {
      totalEmployees,
      activeEmployees,
      presentToday,
      halfDayToday,
      absentToday,
      onLeaveToday,
      pendingLeaves,
      payrollStatus: currentPayroll ? currentPayroll.status : 'NOT_INITIATED',
      currentPayrollGross: currentPayroll ? Number(currentPayroll.totalGross) : activeEmployees * 43000,
      currentPayrollNet: currentPayroll ? Number(currentPayroll.totalNet) : activeEmployees * 38200,
      expiringDocumentsCount: expiringDocuments,
      expiringInsurancesCount: expiringInsurances,
      departmentDistribution,
      branchDistribution,
      recentAlerts: [
        { id: 'al-1', title: 'Rupes Ceramic Certification Renewal', type: 'SKILL', employeeName: 'Ravi Sharma', date: 'In 14 Days' },
        { id: 'al-2', title: 'Group Health Policy Renewal (Star Health)', type: 'INSURANCE', employeeName: 'Studio Technicians Group', date: 'In 21 Days' },
        { id: 'al-3', title: 'Work Anniversary (2 Years)', type: 'ANNIVERSARY', employeeName: 'Suresh Kumar', date: 'Nov 12, 2026' }
      ]
    };
  }

  /**
   * List all employees with rich metadata and filters
   */
  static async listEmployees(tenantId: string, query: {
    search?: string;
    department?: string;
    role?: string;
    branchId?: string;
    status?: string;
  }) {
    await this.sanitizeLegacyEmployees(tenantId);

    const where: any = { tenantId };

    if (query.department) where.department = query.department;
    if (query.role) where.role = query.role;
    if (query.branchId) where.branchId = query.branchId;
    if (query.status) where.employmentStatus = query.status;

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { employeeCode: { contains: query.search, mode: 'insensitive' } },
        { designation: { contains: query.search, mode: 'insensitive' } }
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true, city: true } },
        skills: true,
        insurances: true,
        documents: true,
      },
      orderBy: { name: 'asc' }
    });

    return employees.map(e => ({
      ...e,
      basicSalary: Number(e.basicSalary),
      hra: Number(e.hra),
      conveyance: Number(e.conveyance),
      specialAllowance: Number(e.specialAllowance),
      grossMonthlySalary: Number(e.basicSalary) + Number(e.hra) + Number(e.conveyance) + Number(e.specialAllowance)
    }));
  }

  /**
   * Get single employee full profile (all 11 tabs)
   */
  static async getEmployeeById(tenantId: string, id: string) {
    const employee = await prisma.employee.findFirst({
      where: { id, tenantId },
      include: {
        branch: true,
        attendances: {
          orderBy: { date: 'desc' },
          take: 31
        },
        leaveBalances: {
          include: { leaveType: true }
        },
        leaveRequests: {
          include: { leaveType: true },
          orderBy: { createdAt: 'desc' }
        },
        payrollItems: {
          include: { payrollRun: true },
          orderBy: { createdAt: 'desc' },
          take: 12
        },
        skills: {
          orderBy: { proficiencyLevel: 'desc' }
        },
        documents: {
          orderBy: { createdAt: 'desc' }
        },
        insurances: {
          orderBy: { validTill: 'desc' }
        },
        performanceReviews: {
          orderBy: { periodYear: 'desc' }
        },
        exitRecord: true
      }
    });

    if (!employee) return null;

    return {
      ...employee,
      basicSalary: Number(employee.basicSalary),
      hra: Number(employee.hra),
      conveyance: Number(employee.conveyance),
      specialAllowance: Number(employee.specialAllowance),
      grossMonthlySalary: Number(employee.basicSalary) + Number(employee.hra) + Number(employee.conveyance) + Number(employee.specialAllowance),
      payrollItems: employee.payrollItems.map(p => ({
        ...p,
        basicSalary: Number(p.basicSalary),
        hra: Number(p.hra),
        allowances: Number(p.allowances),
        incentives: Number(p.incentives),
        overtimePay: Number(p.overtimePay),
        grossSalary: Number(p.grossSalary),
        pfDeduction: Number(p.pfDeduction),
        esiDeduction: Number(p.esiDeduction),
        ptDeduction: Number(p.ptDeduction),
        tdsDeduction: Number(p.tdsDeduction),
        totalDeductions: Number(p.totalDeductions),
        netSalary: Number(p.netSalary)
      })),
      insurances: employee.insurances.map(ins => ({
        ...ins,
        coverageAmount: Number(ins.coverageAmount)
      }))
    };
  }

  /**
   * Register a new employee with automatic Employee Code generation
   */
  static async createEmployee(tenantId: string, data: any) {
    const count = await prisma.employee.count({ where: { tenantId } });
    const employeeCode = data.employeeCode || `AS-EMP-${101 + count}`;

    const employee = await prisma.employee.create({
      data: {
        tenantId,
        employeeCode,
        name: data.name,
        email: data.email,
        phone: data.phone,
        role: data.role || 'TECHNICIAN',
        department: data.department || 'Detailing',
        designation: data.designation || 'Detailing Specialist',
        branchId: data.branchId || null,
        employmentType: data.employmentType || 'FULL_TIME',
        employmentStatus: data.employmentStatus || 'CONFIRMED',
        joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
        dob: data.dob ? new Date(data.dob) : null,
        gender: data.gender || 'PREFER_NOT_TO_SAY',
        bloodGroup: data.bloodGroup || null,
        address: data.address || null,
        emergencyContact: data.emergencyContact || null,
        panNumber: data.panNumber || null,
        aadhaarMasked: data.aadhaarMasked || null,
        bankName: data.bankName || null,
        bankAccountNumber: data.bankAccountNumber || null,
        bankIfsc: data.bankIfsc || null,
        basicSalary: new Prisma.Decimal(data.basicSalary || 25000),
        hra: new Prisma.Decimal(data.hra || 10000),
        conveyance: new Prisma.Decimal(data.conveyance || 3000),
        specialAllowance: new Prisma.Decimal(data.specialAllowance || 5000),
        pfApplicable: data.pfApplicable ?? true,
        esiApplicable: data.esiApplicable ?? false,
        ptApplicable: data.ptApplicable ?? true,
        tdsApplicable: data.tdsApplicable ?? false
      }
    });

    // Populate default leave balances
    await this.ensureEmployeeLeaveBalances(tenantId, employee.id);

    return employee;
  }

  /**
   * Update employee details
   */
  static async updateEmployee(tenantId: string, id: string, data: any) {
    const updatePayload: any = { ...data };

    if (data.basicSalary !== undefined) updatePayload.basicSalary = new Prisma.Decimal(data.basicSalary);
    if (data.hra !== undefined) updatePayload.hra = new Prisma.Decimal(data.hra);
    if (data.conveyance !== undefined) updatePayload.conveyance = new Prisma.Decimal(data.conveyance);
    if (data.specialAllowance !== undefined) updatePayload.specialAllowance = new Prisma.Decimal(data.specialAllowance);
    if (data.joiningDate) updatePayload.joiningDate = new Date(data.joiningDate);
    if (data.dob) updatePayload.dob = new Date(data.dob);

    const updated = await prisma.employee.update({
      where: { id },
      data: updatePayload
    });

    return updated;
  }

  /**
   * Record Attendance (Check-in, Check-out, or Manual entry)
   */
  static async recordAttendance(tenantId: string, data: {
    employeeId: string;
    date: string | Date;
    status: string;
    checkIn?: string | Date;
    checkOut?: string | Date;
    workingHours?: number;
    overtimeHours?: number;
    method?: string;
    notes?: string;
  }) {
    const recordDate = new Date(data.date);
    recordDate.setHours(0, 0, 0, 0);

    const existing = await prisma.attendance.findUnique({
      where: {
        tenantId_employeeId_date: {
          tenantId,
          employeeId: data.employeeId,
          date: recordDate
        }
      }
    });

    if (existing) {
      return await prisma.attendance.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          checkIn: data.checkIn ? new Date(data.checkIn) : existing.checkIn,
          checkOut: data.checkOut ? new Date(data.checkOut) : existing.checkOut,
          workingHours: data.workingHours !== undefined ? data.workingHours : existing.workingHours,
          overtimeHours: data.overtimeHours !== undefined ? data.overtimeHours : existing.overtimeHours,
          method: data.method || existing.method,
          notes: data.notes !== undefined ? data.notes : existing.notes
        }
      });
    }

    return await prisma.attendance.create({
      data: {
        tenantId,
        employeeId: data.employeeId,
        date: recordDate,
        status: data.status || 'PRESENT',
        checkIn: data.checkIn ? new Date(data.checkIn) : new Date(),
        checkOut: data.checkOut ? new Date(data.checkOut) : null,
        workingHours: data.workingHours !== undefined ? data.workingHours : 8.0,
        overtimeHours: data.overtimeHours !== undefined ? data.overtimeHours : 0.0,
        method: data.method || 'MANUAL',
        notes: data.notes || null
      }
    });
  }

  /**
   * Apply for Leave with Balance Check
   */
  static async applyLeave(tenantId: string, data: {
    employeeId: string;
    leaveTypeId: string;
    startDate: string;
    endDate: string;
    daysCount: number;
    reason: string;
  }) {
    const year = new Date(data.startDate).getFullYear();
    const balance = await prisma.employeeLeaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          year
        }
      }
    });

    if (balance && (balance.totalDays - balance.usedDays) < data.daysCount) {
      throw new Error(`Insufficient leave balance. Available: ${balance.totalDays - balance.usedDays} days, Requested: ${data.daysCount} days.`);
    }

    const leave = await prisma.leaveRequest.create({
      data: {
        tenantId,
        employeeId: data.employeeId,
        leaveTypeId: data.leaveTypeId,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        daysCount: data.daysCount,
        reason: data.reason,
        status: 'PENDING'
      }
    });

    if (balance) {
      await prisma.employeeLeaveBalance.update({
        where: { id: balance.id },
        data: { pendingDays: balance.pendingDays + data.daysCount }
      });
    }

    return leave;
  }

  /**
   * Approve or Reject Leave Request
   */
  static async updateLeaveStatus(tenantId: string, id: string, status: 'APPROVED' | 'REJECTED', approverId: string, comments?: string) {
    const leave = await prisma.leaveRequest.findFirst({
      where: { id, tenantId },
      include: { leaveType: true }
    });

    if (!leave) throw new Error('Leave request not found');

    const year = leave.startDate.getFullYear();
    const balance = await prisma.employeeLeaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: leave.employeeId,
          leaveTypeId: leave.leaveTypeId,
          year
        }
      }
    });

    if (status === 'APPROVED' && balance) {
      await prisma.employeeLeaveBalance.update({
        where: { id: balance.id },
        data: {
          usedDays: balance.usedDays + leave.daysCount,
          pendingDays: Math.max(0, balance.pendingDays - leave.daysCount)
        }
      });

      // Automatically mark attendance as ON_LEAVE for those dates
      const start = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        await this.recordAttendance(tenantId, {
          employeeId: leave.employeeId,
          date: new Date(d),
          status: 'ON_LEAVE',
          notes: `Approved ${leave.leaveType.name}`
        });
      }
    } else if (status === 'REJECTED' && balance) {
      await prisma.employeeLeaveBalance.update({
        where: { id: balance.id },
        data: {
          pendingDays: Math.max(0, balance.pendingDays - leave.daysCount)
        }
      });
    }

    return await prisma.leaveRequest.update({
      where: { id },
      data: {
        status,
        approverId,
        rejectionReason: comments || null
      }
    });
  }

  /**
   * Generate Monthly Payroll Run using exact Decimal math
   */
  static async generatePayroll(tenantId: string, month: number, year: number) {
    const employees = await prisma.employee.findMany({
      where: { tenantId, active: true }
    });

    let totalGross = new Prisma.Decimal(0);
    let totalDeductions = new Prisma.Decimal(0);
    let totalNet = new Prisma.Decimal(0);

    // Delete existing draft if any
    const existingRun = await prisma.payrollRun.findUnique({
      where: { tenantId_month_year: { tenantId, month, year } }
    });
    if (existingRun && existingRun.status === 'APPROVED') {
      throw new Error(`Payroll for ${month}/${year} has already been approved and cannot be re-calculated.`);
    }
    if (existingRun) {
      await prisma.payrollRun.delete({ where: { id: existingRun.id } });
    }

    const itemsData: any[] = [];

    for (const emp of employees) {
      const basic = emp.basicSalary;
      const hra = emp.hra;
      const allowances = emp.conveyance.add(emp.specialAllowance);
      const incentives = new Prisma.Decimal(emp.completedJobs * 250); // Performance incentive per job
      const overtimePay = new Prisma.Decimal(0);

      const gross = basic.add(hra).add(allowances).add(incentives).add(overtimePay);

      // Statutory deductions (Indian rules)
      // PF: 12% of basic up to standard wage ceiling or basic
      const pf = emp.pfApplicable ? basic.mul(new Prisma.Decimal(0.12)).toDecimalPlaces(2) : new Prisma.Decimal(0);
      // ESI: 0.75% of gross if gross <= 21,000
      const esi = (emp.esiApplicable && gross.lessThanOrEqualTo(21000)) ? gross.mul(new Prisma.Decimal(0.0075)).toDecimalPlaces(2) : new Prisma.Decimal(0);
      // Professional Tax: Flat ₹200/month if gross > 15,000
      const pt = (emp.ptApplicable && gross.greaterThan(15000)) ? new Prisma.Decimal(200.00) : new Prisma.Decimal(0);
      // TDS: simplified estimate or 0 for standard slabs
      const tds = emp.tdsApplicable ? gross.mul(new Prisma.Decimal(0.05)).toDecimalPlaces(2) : new Prisma.Decimal(0);

      const deductions = pf.add(esi).add(pt).add(tds);
      const net = gross.sub(deductions);

      totalGross = totalGross.add(gross);
      totalDeductions = totalDeductions.add(deductions);
      totalNet = totalNet.add(net);

      itemsData.push({
        tenantId,
        employeeId: emp.id,
        daysInMonth: 30,
        payableDays: 30.0,
        unpaidDays: 0.0,
        basicSalary: basic,
        hra,
        allowances,
        incentives,
        overtimePay,
        grossSalary: gross,
        pfDeduction: pf,
        esiDeduction: esi,
        ptDeduction: pt,
        tdsDeduction: tds,
        totalDeductions: deductions,
        netSalary: net,
        paymentStatus: 'PENDING'
      });
    }

    const payrollRun = await prisma.payrollRun.create({
      data: {
        tenantId,
        month,
        year,
        status: 'DRAFT',
        totalGross,
        totalDeductions,
        totalNet,
        employeeCount: employees.length,
        items: {
          create: itemsData
        }
      },
      include: {
        items: {
          include: { employee: true }
        }
      }
    });

    return payrollRun;
  }
}

