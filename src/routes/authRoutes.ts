import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '../prisma';
import { getJwtSecret, authenticateToken } from '../middleware/auth';
import { getDefaultTenantId } from '../middleware/tenant';
import { ensureRbacSeeded } from '../services/rbacCatalog';
import { AccessControlService, logSecurityAudit } from '../services/accessControlService';

const router = Router();

// Brute-force login rate limiting
const loginAttempts: Map<string, { count: number; firstAttempt: number }> = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 60 * 1000;

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, username, password, tenantSlug } = req.body;
    const identifier = String(email || username || '').toLowerCase().trim();
    if (!identifier || !password) {
      return res.status(400).json({ success: false, error: 'Email/Username and password are required' });
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rateLimitKey = `${clientIp}_${identifier}`;
    const now = Date.now();
    const attemptRecord = loginAttempts.get(rateLimitKey);

    if (attemptRecord) {
      if (now - attemptRecord.firstAttempt > LOCKOUT_WINDOW_MS) {
        loginAttempts.delete(rateLimitKey);
      } else if (attemptRecord.count >= MAX_ATTEMPTS) {
        return res.status(429).json({
          success: false,
          error: 'Too many failed login attempts. Please wait 60 seconds before trying again.',
        });
      }
    }

    let targetTenantId: string;
    if (tenantSlug) {
      const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
      if (!tenant) return res.status(401).json({ success: false, error: 'Invalid tenant workspace.' });
      targetTenantId = tenant.id;
    } else {
      const matchingUser = await prisma.user.findFirst({
        where: {
          OR: [{ email: identifier }, { username: identifier }],
        },
      });
      targetTenantId = matchingUser ? matchingUser.tenantId : await getDefaultTenantId();
    }

    await ensureRbacSeeded(targetTenantId);

    const user = await prisma.user.findFirst({
      where: {
        tenantId: targetTenantId,
        OR: [{ email: identifier }, { username: identifier }],
      },
      include: {
        tenant: { select: { id: true, name: true, slug: true, status: true } },
      },
    });

    if (!user || !user.active || user.accountStatus === 'SUSPENDED' || user.accountStatus === 'INACTIVE') {
      const current = loginAttempts.get(rateLimitKey) || { count: 0, firstAttempt: now };
      loginAttempts.set(rateLimitKey, { count: current.count + 1, firstAttempt: current.firstAttempt });
      if (user) {
        await logSecurityAudit({
          tenantId: targetTenantId,
          userId: user.id,
          action: 'LOGIN_FAILED',
          entityType: 'User',
          entityId: user.id,
          details: { reason: 'Account inactive or suspended', identifier },
          ipAddress: String(clientIp),
        });
      }
      return res.status(401).json({ success: false, error: 'Invalid credentials or account suspended.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const current = loginAttempts.get(rateLimitKey) || { count: 0, firstAttempt: now };
      loginAttempts.set(rateLimitKey, { count: current.count + 1, firstAttempt: current.firstAttempt });
      await logSecurityAudit({
        tenantId: targetTenantId,
        userId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        details: { reason: 'Invalid password', identifier },
        ipAddress: String(clientIp),
      });
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    loginAttempts.delete(rateLimitKey);

    // Create refresh session first so sessionId is embedded in JWT for instant revocation
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const session = await prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        userAgent: req.headers['user-agent'] || 'unknown',
        ipAddress: String(clientIp),
        expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const profile = await AccessControlService.resolveUserPermissions(user.id);

    const jwtSecret = getJwtSecret();
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        hierarchyLevel: profile?.hierarchyLevel || user.hierarchyLevel,
        tenantId: user.tenantId,
        name: user.name,
        sessionId: session.id,
      },
      jwtSecret,
      { expiresIn: '24h' }
    );

    await logSecurityAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
      details: { email: user.email, role: user.role, sessionId: session.id },
      ipAddress: String(clientIp),
    });

    return res.json({
      success: true,
      token,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
        employeeCode: user.employeeCode,
        role: user.role,
        hierarchyLevel: profile?.hierarchyLevel || user.hierarchyLevel,
        department: user.department,
        designation: user.designation,
        phone: user.phone,
        avatar: user.avatar,
        tenantId: user.tenantId,
        tenant: user.tenant,
        permissions: profile?.permissions || [],
        allowedModules: profile?.allowedModules || [],
        allowedBranchIds: profile?.allowedBranchIds || [],
        branches: profile?.branches || [],
        permissionVersion: user.permissionVersion,
        canDelegate: user.canDelegate,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Public Employee Invitation / Password Reset Activation
router.post('/accept-invite', async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;
    const result = await AccessControlService.acceptInvitation(token, password);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        tenant: { select: { id: true, name: true, slug: true, status: true } },
        branchAccess: { include: { branch: { select: { id: true, name: true, code: true } } } },
      },
    });

    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    return res.json({
      success: true,
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      employeeCode: user.employeeCode,
      role: user.role,
      hierarchyLevel: req.user!.hierarchyLevel,
      department: user.department,
      designation: user.designation,
      phone: user.phone,
      avatar: user.avatar,
      tenantId: user.tenantId,
      tenant: user.tenant,
      permissions: req.user!.permissions,
      allowedModules: req.user!.allowedModules,
      allowedBranchIds: req.user!.allowedBranchIds,
      branches: user.branchAccess.map((b) => b.branch),
      permissionVersion: req.user!.permissionVersion,
      canDelegate: req.user!.canDelegate,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/logout', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await prisma.userSession.updateMany({
        where: { refreshTokenHash: hash },
        data: { revokedAt: new Date() },
      });
    }
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
