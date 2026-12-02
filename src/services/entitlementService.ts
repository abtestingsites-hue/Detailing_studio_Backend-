import { prisma } from '../prisma';
import { subscriptionService } from './subscriptionService';

export interface QuotaCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  remaining: number;
  metric: string;
}

export class EntitlementService {
  /**
   * Retrieves effective entitlements for a tenant, resolving plan features and tenant-specific overrides
   */
  async getTenantEntitlements(tenantId: string) {
    const sub = await subscriptionService.getTenantSubscription(tenantId);
    const overrides = await prisma.featureEntitlement.findMany({
      where: { tenantId }
    });

    const overrideMap = new Map<string, { enabled: boolean; limitValue: number | null }>();
    for (const ov of overrides) {
      overrideMap.set(ov.featureKey, { enabled: ov.enabled, limitValue: ov.limitValue });
    }

    const planFeatures: string[] = sub.parsedFeatures;
    const effectiveFeatures: Record<string, boolean> = {};

    for (const feat of planFeatures) {
      effectiveFeatures[feat] = true;
    }

    for (const [key, val] of overrideMap.entries()) {
      effectiveFeatures[key] = val.enabled;
    }

    // Limits calculation
    const branchOverride = overrideMap.get('branches.max')?.limitValue;
    const staffOverride = overrideMap.get('staff.max')?.limitValue;
    const aiOverride = overrideMap.get('ai_queries.max')?.limitValue;
    const storageOverride = overrideMap.get('storage_gb.max')?.limitValue;

    return {
      subscriptionStatus: sub.status,
      planCode: sub.plan.code,
      planName: sub.plan.name,
      features: effectiveFeatures,
      limits: {
        maxBranches: branchOverride !== undefined && branchOverride !== null ? branchOverride : sub.plan.maxBranches,
        maxTechnicians: staffOverride !== undefined && staffOverride !== null ? staffOverride : sub.plan.maxTechnicians,
        aiQueriesPerMonth: aiOverride !== undefined && aiOverride !== null ? aiOverride : sub.plan.aiQueriesPerMonth,
        maxStorageGb: storageOverride !== undefined && storageOverride !== null ? storageOverride : sub.plan.maxStorageGb
      }
    };
  }

  /**
   * Verifies if tenant has access to a specific named capability
   */
  async checkFeatureAccess(tenantId: string, featureKey: string): Promise<boolean> {
    const entitlements = await this.getTenantEntitlements(tenantId);

    // Suspended or cancelled accounts cannot perform write actions
    if (entitlements.subscriptionStatus === 'SUSPENDED' || entitlements.subscriptionStatus === 'CANCELLED') {
      return false;
    }

    // Always allow basic features on trial or active plans
    if (featureKey === 'crm_basic' || featureKey === 'workshop_flow' || featureKey === 'basic_invoicing') {
      return true;
    }

    return !!entitlements.features[featureKey];
  }

  /**
   * Enforces branch creation limits against active subscription quotas
   */
  async checkBranchQuota(tenantId: string): Promise<QuotaCheckResult> {
    const entitlements = await this.getTenantEntitlements(tenantId);
    const currentBranchCount = await prisma.branch.count({
      where: { tenantId }
    });

    const limit = entitlements.limits.maxBranches;
    return {
      allowed: currentBranchCount < limit,
      current: currentBranchCount,
      limit,
      remaining: Math.max(0, limit - currentBranchCount),
      metric: 'BRANCHES'
    };
  }

  /**
   * Enforces staff accounts limits against active subscription quotas
   */
  async checkStaffQuota(tenantId: string): Promise<QuotaCheckResult> {
    const entitlements = await this.getTenantEntitlements(tenantId);
    const currentUserCount = await prisma.user.count({
      where: { tenantId }
    });

    const limit = entitlements.limits.maxTechnicians;
    return {
      allowed: currentUserCount < limit,
      current: currentUserCount,
      limit,
      remaining: Math.max(0, limit - currentUserCount),
      metric: 'STAFF'
    };
  }

  /**
   * Enforces monthly AI query consumption limits
   */
  async checkAIQuota(tenantId: string): Promise<QuotaCheckResult> {
    const entitlements = await this.getTenantEntitlements(tenantId);
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const usageAgg = await prisma.usageRecord.aggregate({
      where: {
        tenantId,
        metricKey: 'AI_QUERIES',
        recordedAt: { gte: startOfMonth }
      },
      _sum: {
        quantity: true
      }
    });

    const currentUsage = Math.round(usageAgg._sum.quantity || 0);
    const limit = entitlements.limits.aiQueriesPerMonth;

    return {
      allowed: currentUsage < limit,
      current: currentUsage,
      limit,
      remaining: Math.max(0, limit - currentUsage),
      metric: 'AI_QUERIES'
    };
  }

  /**
   * Records metered usage telemetry
   */
  async recordUsage(tenantId: string, metricKey: string, quantity: number = 1) {
    return prisma.usageRecord.create({
      data: {
        tenantId,
        metricKey,
        quantity
      }
    });
  }

  /**
   * Generates a comprehensive real-time usage overview dashboard for tenant administrators
   */
  async getUsageOverview(tenantId: string) {
    const [entitlements, branchQuota, staffQuota, aiQuota] = await Promise.all([
      this.getTenantEntitlements(tenantId),
      this.checkBranchQuota(tenantId),
      this.checkStaffQuota(tenantId),
      this.checkAIQuota(tenantId)
    ]);

    const branchPercent = Math.min(100, Math.round((branchQuota.current / branchQuota.limit) * 100));
    const staffPercent = Math.min(100, Math.round((staffQuota.current / staffQuota.limit) * 100));
    const aiPercent = Math.min(100, Math.round((aiQuota.current / aiQuota.limit) * 100));

    // Storage metric estimate from project updates media count
    const mediaCount = await prisma.projectUpdate.count({ where: { jobCard: { tenantId } } });
    const storageCurrentGb = Math.round((mediaCount * 0.04 + 0.5) * 10) / 10;
    const storageLimitGb = entitlements.limits.maxStorageGb;
    const storagePercent = Math.min(100, Math.round((storageCurrentGb / storageLimitGb) * 100));

    return {
      planName: entitlements.planName,
      planCode: entitlements.planCode,
      subscriptionStatus: entitlements.subscriptionStatus,
      features: entitlements.features,
      is3DPortalEntitled: !!entitlements.features['portal_3d_vehicle'],
      has80PercentWarning: branchPercent >= 80 || staffPercent >= 80 || aiPercent >= 80 || storagePercent >= 80,
      usage: [
        {
          name: 'Active Branches',
          metric: 'BRANCHES',
          current: branchQuota.current,
          limit: branchQuota.limit,
          remaining: branchQuota.remaining,
          unit: 'locations',
          percent: branchPercent,
          warning80: branchPercent >= 80,
          isExhausted: !branchQuota.allowed
        },
        {
          name: 'Staff & Technicians',
          metric: 'STAFF',
          current: staffQuota.current,
          limit: staffQuota.limit,
          remaining: staffQuota.remaining,
          unit: 'users',
          percent: staffPercent,
          warning80: staffPercent >= 80,
          isExhausted: !staffQuota.allowed
        },
        {
          name: 'Monthly AI Studio Queries',
          metric: 'AI_QUERIES',
          current: aiQuota.current,
          limit: aiQuota.limit,
          remaining: aiQuota.remaining,
          unit: 'queries',
          percent: aiPercent,
          warning80: aiPercent >= 80,
          isExhausted: !aiQuota.allowed
        },
        {
          name: 'Encrypted Cloud Storage',
          metric: 'STORAGE',
          current: storageCurrentGb,
          limit: storageLimitGb,
          remaining: Math.max(0, storageLimitGb - storageCurrentGb),
          unit: 'GB',
          percent: storagePercent,
          warning80: storagePercent >= 80,
          isExhausted: storageCurrentGb >= storageLimitGb
        }
      ]
    };
  }
}

export const entitlementService = new EntitlementService();

