import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';

export class PlatformAdminService {
  /**
   * Aggregates platform-wide financial and operational metrics
   */
  async getDashboardMetrics() {
    const [
      totalTenants,
      activeTenants,
      trialTenants,
      suspendedTenants,
      cancelledTenants,
      totalBranches,
      totalEmployees,
      totalVehicles,
      subscriptions
    ] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      prisma.tenant.count({ where: { status: 'TRIAL' } }),
      prisma.tenant.count({ where: { status: 'SUSPENDED' } }),
      prisma.tenant.count({ where: { status: 'CANCELLED' } }),
      prisma.branch.count(),
      prisma.employee.count(),
      prisma.vehicle.count(),
      prisma.subscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: true }
      })
    ]);

    // Calculate MRR from active subscriptions
    let mrr = 0;
    const planDistribution: Record<string, number> = {};

    for (const sub of subscriptions) {
      const planCode = sub.plan.code;
      planDistribution[planCode] = (planDistribution[planCode] || 0) + 1;

      if (sub.billingCycle === 'YEARLY') {
        mrr += Number(sub.plan.priceYearly) / 12;
      } else {
        mrr += Number(sub.plan.priceMonthly);
      }
    }

    const arr = mrr * 12;

    return {
      overview: {
        totalTenants,
        activeTenants,
        trialTenants,
        suspendedTenants,
        cancelledTenants,
        totalBranches,
        totalEmployees,
        totalVehicles,
        mrr: Math.round(mrr * 100) / 100,
        arr: Math.round(arr * 100) / 100,
        currency: 'INR'
      },
      planDistribution
    };
  }

  /**
   * Returns paginated and searchable tenant directory
   */
  async getTenants(query: { search?: string; status?: string; limit?: number; offset?: number }) {
    const { search, status, limit = 50, offset = 0 } = query;

    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [tenants, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          subscription: {
            include: { plan: true }
          },
          _count: {
            select: {
              branches: true,
              employees: true,
              jobCards: true,
              customers: true
            }
          }
        }
      }),
      prisma.tenant.count({ where })
    ]);

    return { tenants, total, limit, offset };
  }

  /**
   * Retrieves single tenant comprehensive operational diagnostic profile
   */
  async getTenantDetails(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: {
          include: { plan: true }
        },
        branches: true,
        entitlements: true,
        subscriptionEvents: {
          take: 10,
          orderBy: { createdAt: 'desc' }
        },
        _count: {
          select: {
            branches: true,
            employees: true,
            users: true,
            customers: true,
            vehicles: true,
            jobCards: true,
            invoices: true
          }
        }
      }
    });

    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    return tenant;
  }

  /**
   * Platform administrative tenant status mutation with audit trail
   */
  async updateTenantStatus(tenantId: string, status: string, actorId: string, reason: string) {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new Error('Tenant not found');

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: { status }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: actorId,
        action: 'UPDATE_STATUS',
        entityType: 'Tenant',
        entityId: tenantId,
        details: JSON.stringify({ previousStatus: tenant.status, newStatus: status, reason })
      }
    });

    return updated;
  }

  /**
   * Platform administrative plan override
   */
  async overrideSubscription(
    tenantId: string,
    params: { planCodeOrId: string; status?: string; billingCycle?: string; durationMonths?: number },
    actorId: string,
    reason: string
  ) {
    const plan = await prisma.subscriptionPlan.findFirst({
      where: {
        OR: [{ id: params.planCodeOrId }, { code: params.planCodeOrId }]
      }
    });

    if (!plan) throw new Error('Target plan not found');

    const duration = params.durationMonths || (params.billingCycle === 'YEARLY' ? 12 : 1);
    const newEnd = new Date();
    newEnd.setMonth(newEnd.getMonth() + duration);

    const sub = await prisma.subscription.upsert({
      where: { tenantId },
      create: {
        tenantId,
        planId: plan.id,
        status: params.status || 'ACTIVE',
        billingCycle: params.billingCycle || 'MONTHLY',
        currentPeriodEnd: newEnd
      },
      update: {
        planId: plan.id,
        status: params.status || undefined,
        billingCycle: params.billingCycle || undefined,
        currentPeriodEnd: newEnd
      },
      include: { plan: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: actorId,
        action: 'OVERRIDE_SUBSCRIPTION',
        entityType: 'Subscription',
        entityId: sub.id,
        details: JSON.stringify({ plan: plan.code, reason, params })
      }
    });

    return sub;
  }

  /**
   * Platform-wide system operational telemetry
   */
  async getTelemetry() {
    const mem = process.memoryUsage();
    const [recentAudits, recentSubEvents, aiQueryAgg, totalExecutions, failedExecutions, totalCommunications] = await Promise.all([
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.subscriptionEvent.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: { tenant: { select: { name: true, slug: true } } }
      }),
      prisma.usageRecord.aggregate({
        where: { metricKey: 'AI_QUERIES' },
        _sum: { quantity: true }
      }),
      prisma.automationExecution.count(),
      prisma.automationExecution.count({ where: { status: 'FAILED' } }),
      prisma.communicationLog.count()
    ]);

    const totalAiQueries = Math.round(aiQueryAgg._sum.quantity || 0);
    const estimatedAiCostUsd = Math.round(totalAiQueries * 0.00015 * 100) / 100;

    return {
      runtime: {
        nodeVersion: process.version,
        platform: process.platform,
        uptimeSeconds: Math.round(process.uptime()),
        memory: {
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
          rssMb: Math.round(mem.rss / 1024 / 1024)
        }
      },
      aiAndAutomation: {
        totalAiQueries,
        estimatedAiCostUsd,
        totalExecutions,
        failedExecutions,
        totalCommunications
      },
      telemetry: {
        recentAudits,
        recentSubEvents
      }
    };
  }
}

export const platformAdminService = new PlatformAdminService();

