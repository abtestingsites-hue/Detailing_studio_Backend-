import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { FinanceService } from '../services/financeService';
import { QuotationService } from '../services/quotationService';

const router = Router();

// Protect dashboard stats with JWT authentication and granular RBAC permission
router.use(authenticateToken);
router.use(requirePermission('reports.dashboard.read'));

router.get('/stats', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId!;

    // Optional branch filtering
    let targetBranchId: string | undefined;
    if (req.query.branch && req.query.branch !== 'all') {
      const branchQuery = String(req.query.branch).trim();
      const branch = await prisma.branch.findFirst({
        where: {
          tenantId,
          OR: [
            { id: branchQuery },
            { code: branchQuery },
            { code: { startsWith: branchQuery, mode: 'insensitive' } },
            { name: { contains: branchQuery, mode: 'insensitive' } }
          ]
        }
      });

      if (branch) {
        // If user is restricted to specific branches, verify access
        if (req.user && !['OWNER', 'ADMIN', 'SUPER_ADMIN', 'PLATFORM_SUPER_ADMIN'].includes(req.user.role)) {
          const userBranchCount = await prisma.userBranchAccess.count({
            where: { userId: req.user.id }
          });
          if (userBranchCount > 0) {
            const hasAccess = await prisma.userBranchAccess.findUnique({
              where: {
                userId_branchId: {
                  userId: req.user.id,
                  branchId: branch.id
                }
              }
            });
            if (!hasAccess) {
              return res.status(403).json({
                success: false,
                error: {
                  code: 'BRANCH_ACCESS_DENIED',
                  message: `Forbidden: You do not have authorization to access branch ${branch.name}.`
                }
              });
            }
          }
        }
        targetBranchId = branch.id;
      }
    }

    const branchFilter = targetBranchId ? { branchId: targetBranchId } : {};

    // 1. Authoritative Financial Accounting Metrics & Quotation Pipeline
    const [finMetrics, monthlyRevenue, quotationAnalytics] = await Promise.all([
      FinanceService.calculateFinancialMetrics(tenantId, { branchId: targetBranchId }),
      FinanceService.getMonthlyFinancialTrend(tenantId, { branchId: targetBranchId, monthsCount: 6 }),
      QuotationService.getQuotationAnalytics(tenantId, targetBranchId)
    ]);

    // 2. Operational Entities
    const [
      customersCount,
      leads,
      jobCards,
      bookings,
      products
    ] = await Promise.all([
      prisma.customer.count({ where: { tenantId } }),
      prisma.lead.findMany({ where: { tenantId } }),
      prisma.jobCard.findMany({
        where: { tenantId, ...branchFilter },
        include: {
          vehicle: true,
          customer: true
        }
      }),
      prisma.booking.findMany({ where: { tenantId, ...branchFilter } }),
      prisma.product.findMany({ where: { tenantId } })
    ]);

    const newLeadsCount = leads.filter(l => l.status === 'NEW').length;
    const wonLeadsCount = leads.filter(l => l.status === 'WON').length;
    const leadConversionRate = leads.length > 0
      ? Math.round((wonLeadsCount / leads.length) * 100)
      : 0;

    const activeProjects = jobCards.filter(j =>
      !['READY_FOR_DELIVERY', 'DELIVERED'].includes(j.status)
    ).length;
    const completedProjects = jobCards.filter(j => j.status === 'DELIVERED').length;

    const now = new Date();
    const delayedProjects = jobCards.filter(j =>
      !['READY_FOR_DELIVERY', 'DELIVERED'].includes(j.status) &&
      j.estimatedDeliveryDate &&
      new Date(j.estimatedDeliveryDate) < now
    ).length;

    const todayDateString = now.toISOString().split('T')[0];
    const todayAppointments = bookings.filter(b =>
      b.bookingDate && new Date(b.bookingDate).toISOString().split('T')[0] === todayDateString
    ).length;

    const lowStockAlerts = products.filter(p => Number(p.stockQuantity) <= Number(p.minStockLevel)).length;

    let carRevenue = 0;
    let bikeRevenue = 0;
    jobCards.forEach(jc => {
      const cost = Number(jc.estimatedCost || 0);
      if (jc.vehicle?.type === 'BIKE') {
        bikeRevenue += cost;
      } else {
        carRevenue += cost;
      }
    });

    const categoryBreakdown = [
      { name: 'Ceramic Coating', value: Math.round(carRevenue * 0.45) },
      { name: 'PPF Installation', value: Math.round(carRevenue * 0.35) },
      { name: 'Bike Detailing', value: bikeRevenue },
      { name: 'Paint Correction', value: Math.round(carRevenue * 0.15) },
      { name: 'Custom Accessories', value: Math.round(carRevenue * 0.05) }
    ];

    const leadFunnel = [
      { stage: 'New Enquiries', count: leads.filter(l => l.status === 'NEW').length },
      { stage: 'Consultation & Inspection', count: leads.filter(l => ['CONTACTED', 'INSPECTION'].includes(l.status)).length },
      { stage: 'Quotation Presented', count: leads.filter(l => ['QUOTED', 'ESTIMATE_SENT'].includes(l.status)).length },
      { stage: 'Work Approved', count: leads.filter(l => ['APPROVED', 'CONFIRMED'].includes(l.status)).length },
      { stage: 'Job Card Created (Won)', count: wonLeadsCount },
    ];

    const statsPayload = {
      totalRevenue: finMetrics.totalRevenue,
      totalInvoiceValue: finMetrics.totalInvoiceValue,
      totalPaymentsCollected: finMetrics.totalPaymentsCollected,
      refundedAmount: finMetrics.refundedAmount,
      netCollections: finMetrics.netCollections,
      manualAdjustments: finMetrics.manualAdjustments,
      netProfit: finMetrics.netProfit,
      grossMargin: finMetrics.operatingMarginPercent,
      pendingPayments: finMetrics.pendingPayments,
      outstandingReceivables: finMetrics.outstandingReceivables,
      activeProjects,
      completedProjects,
      delayedProjects,
      newLeads: newLeadsCount,
      newLeadsCount,
      leadConversionRate,
      todayAppointments,
      lowStockAlerts,
      totalCustomers: customersCount,
      quotationAnalytics
    };

    return res.json({
      success: true,
      kpis: statsPayload,
      metrics: statsPayload,
      charts: {
        monthlyRevenue,
        categoryRevenue: categoryBreakdown,
        categoryBreakdown,
        leadFunnel,
        carVsBike: [
          { name: 'Cars', value: carRevenue },
          { name: 'Bikes', value: bikeRevenue }
        ]
      },
      bayStatus: [
        { bay: 'Bay 1 (PPF Cleanroom)', currentVehicle: 'BMW M340i (KA-03-NB-8822)', technician: 'Ravi Sharma', status: 'IN_PROGRESS', progress: 65 },
        { bay: 'Bay 2 (Ceramic Coating)', currentVehicle: 'Hyundai Creta (KA-01-MJ-4050)', technician: 'Suresh K', status: 'IN_PROGRESS', progress: 40 },
        { bay: 'Bay 3 (Wash & Prep)', currentVehicle: 'Thar Roxx (KA-04-EK-9900)', technician: 'Anand Verma', status: 'PREPARATION', progress: 20 },
        { bay: 'Bay 4 (Final Inspection)', currentVehicle: 'RE Hunter 350 (KA-05-JL-1212)', technician: 'Vikramaditya Rao', status: 'FINAL_INSPECTION', progress: 90 },
      ]
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: { code: 'DASHBOARD_ERROR', message: err.message } });
  }
});

export default router;
