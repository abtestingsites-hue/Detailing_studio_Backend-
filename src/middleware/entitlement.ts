import { Request, Response, NextFunction } from 'express';
import { entitlementService } from '../services/entitlementService';

export function requireFeature(featureKey: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = req.tenantId;
      if (!tenantId) {
        return res.status(400).json({ success: false, error: 'Tenant context required.' });
      }

      const hasAccess = await entitlementService.checkFeatureAccess(tenantId, featureKey);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FEATURE_NOT_AVAILABLE',
            message: `Feature '${featureKey}' is not included in your current subscription plan. Please upgrade to unlock this capability.`,
            featureKey,
            upgradeRequired: true
          }
        });
      }

      next();
    } catch (err: any) {
      return res.status(500).json({ success: false, error: { code: 'ENTITLEMENT_CHECK_ERROR', message: err.message } });
    }
  };
}

export function requireBranchQuota() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = req.tenantId;
      if (!tenantId) {
        return res.status(400).json({ success: false, error: 'Tenant context required.' });
      }

      const check = await entitlementService.checkBranchQuota(tenantId);
      if (!check.allowed) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'PLAN_LIMIT_REACHED',
            message: `Active branch limit (${check.limit}) reached for your subscription. Upgrade your plan to add more branches.`,
            metric: 'BRANCHES',
            current: check.current,
            limit: check.limit,
            upgradeRequired: true
          }
        });
      }

      next();
    } catch (err: any) {
      return res.status(500).json({ success: false, error: { code: 'QUOTA_CHECK_ERROR', message: err.message } });
    }
  };
}

export function requireStaffQuota() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = req.tenantId;
      if (!tenantId) {
        return res.status(400).json({ success: false, error: 'Tenant context required.' });
      }

      const check = await entitlementService.checkStaffQuota(tenantId);
      if (!check.allowed) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'PLAN_LIMIT_REACHED',
            message: `Staff account limit (${check.limit}) reached for your subscription. Upgrade your plan to add more staff members.`,
            metric: 'STAFF',
            current: check.current,
            limit: check.limit,
            upgradeRequired: true
          }
        });
      }

      next();
    } catch (err: any) {
      return res.status(500).json({ success: false, error: { code: 'QUOTA_CHECK_ERROR', message: err.message } });
    }
  };
}

export function requireAIQuota() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = req.tenantId;
      if (!tenantId) {
        return res.status(400).json({ success: false, error: 'Tenant context required.' });
      }

      const check = await entitlementService.checkAIQuota(tenantId);
      if (!check.allowed) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'USAGE_QUOTA_EXCEEDED',
            message: `Monthly AI Copilot query quota (${check.limit}) exhausted. Quota will reset on the 1st of next month, or you can upgrade your plan immediately.`,
            metric: 'AI_QUERIES',
            current: check.current,
            limit: check.limit,
            upgradeRequired: true
          }
        });
      }

      next();
    } catch (err: any) {
      return res.status(500).json({ success: false, error: { code: 'AI_QUOTA_CHECK_ERROR', message: err.message } });
    }
  };
}

