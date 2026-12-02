import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { ensureRbacSeeded } from '../services/rbacCatalog';
import { AccessControlService, logSecurityAudit } from '../services/accessControlService';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  hierarchyLevel: number;
  tenantId: string;
  name: string;
  department?: string | null;
  permissions: string[];
  allowedModules: string[];
  allowedBranchIds: string[];
  permissionVersion: number;
  canDelegate: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      tenantId?: string;
    }
  }
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable is not defined in production.');
    }
    return 'autostudio-enterprise-production-jwt-secret-key-360-super-secure';
  }
  return secret;
}

export function getJwtRefreshSecret(): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_REFRESH_SECRET environment variable is not defined in production.');
    }
    return 'autostudio-enterprise-refresh-secret-key-360-super-secure';
  }
  return secret;
}

/**
 * Verifies JWT token, active session, account status, and resolves live RBAC permissions
 */
export async function authenticateToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required. No bearer token provided.' },
      });
    }

    const token = authHeader.split(' ')[1];
    const secret = getJwtSecret();

    let decoded: any;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: { code: 'TOKEN_EXPIRED', message: 'Authentication session expired. Please log in again.' },
        });
      }
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid or forged authentication token.' },
      });
    }

    // Verify session was not revoked (cross-device revocation enforcement)
    if (decoded.sessionId) {
      const session = await prisma.userSession.findUnique({
        where: { id: decoded.sessionId },
      });
      if (!session || session.revokedAt !== null || session.expiresAt < new Date()) {
        return res.status(401).json({
          success: false,
          error: { code: 'SESSION_REVOKED', message: 'Your session has been revoked. Please sign in again.' },
        });
      }
    }

    const basicUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, tenantId: true, active: true, accountStatus: true },
    });

    if (!basicUser || !basicUser.active || basicUser.accountStatus === 'SUSPENDED' || basicUser.accountStatus === 'INACTIVE') {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_DEACTIVATED', message: 'User account not found, suspended, or deactivated.' },
      });
    }

    // Ensure RBAC templates & migrations are seeded for tenant (cached O(1) after first call)
    await ensureRbacSeeded(basicUser.tenantId);

    const profile = await AccessControlService.resolveUserPermissions(basicUser.id);
    if (!profile) {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User access profile unavailable.' },
      });
    }

    req.user = {
      id: profile.user.id,
      email: profile.user.email,
      role: profile.user.role,
      hierarchyLevel: profile.hierarchyLevel,
      tenantId: profile.user.tenantId,
      name: profile.user.name,
      department: profile.user.department,
      permissions: profile.permissions,
      allowedModules: profile.allowedModules,
      allowedBranchIds: profile.allowedBranchIds,
      permissionVersion: profile.user.permissionVersion,
      canDelegate: profile.user.canDelegate,
    };

    req.tenantId = profile.user.tenantId;
    res.setHeader('X-Permission-Version', String(profile.user.permissionVersion));
    next();
  } catch (err: any) {
    return res.status(500).json({ success: false, error: { code: 'AUTH_ERROR', message: err.message } });
  }
}

/**
 * Optional authentication: if Bearer token is provided, parses it.
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticateToken(req, res, next);
  }
  next();
}

/**
 * Enforces granular RBAC permission checks (Deny-by-default).
 * Only Level 1 Super Admin (PLATFORM_SUPER_ADMIN / SUPER_ADMIN) has global bypass.
 * Studio Admin (Level 2) and all staff must hold the explicit delegated permission.
 */
export function requirePermission(...requiredSlugs: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }

    const isSuperAdmin =
      req.user.hierarchyLevel === 1 ||
      req.user.role === 'SUPER_ADMIN' ||
      req.user.role === 'PLATFORM_SUPER_ADMIN';

    if (isSuperAdmin) {
      return next();
    }

    const userPerms = new Set(req.user.permissions || []);
    const hasAny = requiredSlugs.some((slug) => userPerms.has(slug));
    if (hasAny) {
      return next();
    }

    await logSecurityAudit({
      tenantId: req.user.tenantId,
      userId: req.user.id,
      action: 'UNAUTHORIZED_ACCESS_ATTEMPT',
      entityType: 'Endpoint',
      details: {
        method: req.method,
        path: req.originalUrl,
        requiredPermissions: requiredSlugs,
        userRole: req.user.role,
      },
      ipAddress: req.ip || req.socket.remoteAddress,
    });

    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: `Forbidden. Missing required permission: ${requiredSlugs.join(' or ')}`,
      },
    });
  };
}

/**
 * Enforces Branch-level access control when a user is restricted to specific branches
 */
export function requireBranchAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
  }
  const isSuperAdmin = req.user.hierarchyLevel === 1 || req.user.role === 'PLATFORM_SUPER_ADMIN';
  if (isSuperAdmin || req.user.allowedBranchIds.length === 0) {
    return next();
  }

  const requestedBranch = String(req.query.branchId || req.body?.branchId || '').trim();
  if (requestedBranch && requestedBranch !== 'all' && !req.user.allowedBranchIds.includes(requestedBranch)) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'BRANCH_ACCESS_DENIED',
        message: 'Forbidden: You do not have access to this branch.',
      },
    });
  }
  next();
}
