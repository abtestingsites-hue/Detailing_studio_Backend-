import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';

let cachedDefaultTenantId: string | null = null;

export async function getDefaultTenantId(): Promise<string> {
  if (cachedDefaultTenantId) return cachedDefaultTenantId;
  const tenant = await prisma.tenant.findUnique({
    where: { slug: 'elite-detailing' }
  });
  if (tenant) {
    cachedDefaultTenantId = tenant.id;
    return tenant.id;
  }
  const first = await prisma.tenant.findFirst();
  if (first) {
    cachedDefaultTenantId = first.id;
    return first.id;
  }
  throw new Error('No active tenant found in database.');
}

/**
 * Resolves trusted tenant context from authenticated user or validated workspace header.
 * Rejects unauthorized cross-tenant requests.
 */
export async function resolveTenantContext(req: Request, res: Response, next: NextFunction) {
  try {
    const requestedTenantHeader = (req.headers['x-tenant-id'] as string)?.trim();

    // 1. If user is authenticated, derive tenant from validated session
    if (req.user && req.user.tenantId) {
      if (requestedTenantHeader) {
        const isSuperAdmin = req.user.role === 'SUPER_ADMIN' || req.user.role === 'PLATFORM_SUPER_ADMIN';

        // Check if header matches the user's own tenant directly by ID
        let matchesOwnTenant = (requestedTenantHeader === req.user.tenantId);

        // Also check if header matches user's own tenant slug or code (e.g. 'elite-detailing' or 'ELITE-01')
        if (!matchesOwnTenant) {
          const userTenant = await prisma.tenant.findUnique({
            where: { id: req.user.tenantId }
          });
          if (userTenant && (userTenant.slug === requestedTenantHeader || userTenant.code === requestedTenantHeader)) {
            matchesOwnTenant = true;
          }
        }

        if (!matchesOwnTenant) {
          if (!isSuperAdmin) {
            return res.status(403).json({
              success: false,
              error: {
                code: 'CROSS_TENANT_FORBIDDEN',
                message: 'Security Violation: You do not have authorization to access this tenant workspace.'
              }
            });
          }

          // Platform Super Admin is authorized to access any valid tenant workspace
          const targetTenant = await prisma.tenant.findFirst({
            where: {
              OR: [
                { id: requestedTenantHeader },
                { slug: requestedTenantHeader },
                { code: requestedTenantHeader }
              ]
            }
          });
          if (!targetTenant) {
            return res.status(404).json({
              success: false,
              error: {
                code: 'TENANT_NOT_FOUND',
                message: 'Requested tenant workspace does not exist.'
              }
            });
          }
          req.tenantId = targetTenant.id;
        } else {
          req.tenantId = req.user.tenantId;
        }
      } else {
        req.tenantId = req.user.tenantId;
      }
      return next();
    }

    // 2. If an unauthenticated caller provides x-tenant-id:
    if (requestedTenantHeader) {
      const defaultTenantId = await getDefaultTenantId();
      const defaultTenant = await prisma.tenant.findUnique({ where: { id: defaultTenantId } });

      const isDefaultContext =
        requestedTenantHeader === defaultTenantId ||
        requestedTenantHeader === '1' ||
        requestedTenantHeader === 'tenant-1' ||
        (defaultTenant && (
          requestedTenantHeader === defaultTenant.slug ||
          requestedTenantHeader === defaultTenant.code ||
          requestedTenantHeader === defaultTenant.name
        ));

      if (!isDefaultContext) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'CROSS_TENANT_FORBIDDEN',
            message: 'Security Violation: Unauthenticated requests cannot specify arbitrary tenant context.'
          }
        });
      }

      req.tenantId = defaultTenantId;
      return next();
    }

    // 3. Default fallback for unauthenticated public/operational endpoints
    req.tenantId = await getDefaultTenantId();
    next();
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: { code: 'TENANT_RESOLUTION_ERROR', message: err.message }
    });
  }
}
