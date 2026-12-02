import { Request, Response, NextFunction } from 'express';

export function requirePlatformSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required to access platform administration.' }
    });
  }

  // Strict check: only PLATFORM_SUPER_ADMIN or SUPER_ADMIN is allowed
  const role = req.user.role;
  if (role !== 'PLATFORM_SUPER_ADMIN' && role !== 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN_PLATFORM_RESOURCE',
        message: 'Security Violation: Access denied. Platform Super Admin credentials required.'
      }
    });
  }

  next();
}

