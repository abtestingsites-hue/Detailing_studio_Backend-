import { Router, Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { AccessControlService } from '../services/accessControlService';

const router = Router();

// All Access Control routes require valid JWT authentication
router.use(authenticateToken);

// GET Users, Summary Metrics, Roles, Branches, Permission Catalog, Recent Login Activity
router.get('/users', requirePermission('access.users.view'), async (req: Request, res: Response) => {
  try {
    const data = await AccessControlService.listUsersAndStats(req.tenantId!);
    return res.json({ success: true, ...data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// CREATE Employee User Account + Invitation
router.post('/users', requirePermission('access.users.create'), async (req: Request, res: Response) => {
  try {
    const result = await AccessControlService.createUserAccount(
      req.user!,
      req.tenantId!,
      req.body,
      req.ip || req.socket.remoteAddress
    );
    return res.status(201).json({ success: true, ...result });
  } catch (err: any) {
    const status = err.message.includes('Forbidden') || err.message.includes('Delegation') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message });
  }
});

// UPDATE User Role, Permissions, Branches
router.put('/users/:id', requirePermission('access.users.edit', 'access.permissions.assign'), async (req: Request, res: Response) => {
  try {
    const profile = await AccessControlService.updateUserAccess(
      req.user!,
      req.tenantId!,
      req.params.id,
      req.body,
      req.ip || req.socket.remoteAddress
    );
    return res.json({ success: true, profile });
  } catch (err: any) {
    const status = err.message.includes('Forbidden') || err.message.includes('Delegation') || err.message.includes('Security Policy') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message });
  }
});

// SUSPEND / REACTIVATE User
router.post('/users/:id/status', requirePermission('access.users.suspend'), async (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    const result = await AccessControlService.setAccountStatus(
      req.user!,
      req.tenantId!,
      req.params.id,
      status,
      req.ip || req.socket.remoteAddress
    );
    return res.json(result);
  } catch (err: any) {
    const code = err.message.includes('Forbidden') ? 403 : 400;
    return res.status(code).json({ success: false, error: err.message });
  }
});

// REVOKE All Active Sessions
router.post('/users/:id/revoke-sessions', requirePermission('access.users.suspend'), async (req: Request, res: Response) => {
  try {
    const result = await AccessControlService.revokeSessions(
      req.user!,
      req.tenantId!,
      req.params.id,
      req.ip || req.socket.remoteAddress
    );
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// GENERATE Credential Reset Link
router.post('/users/:id/reset-credentials', requirePermission('access.users.edit'), async (req: Request, res: Response) => {
  try {
    const result = await AccessControlService.generateCredentialReset(
      req.user!,
      req.tenantId!,
      req.params.id,
      req.ip || req.socket.remoteAddress
    );
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// CREATE Custom Role
router.post('/roles', requirePermission('access.roles.manage'), async (req: Request, res: Response) => {
  try {
    const role = await AccessControlService.createCustomRole(
      req.user!,
      req.tenantId!,
      req.body,
      req.ip || req.socket.remoteAddress
    );
    return res.status(201).json({ success: true, role });
  } catch (err: any) {
    const status = err.message.includes('Forbidden') || err.message.includes('Delegation') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message });
  }
});

// GET Security & Access Control Audit Logs
router.get('/audit-logs', requirePermission('access.audit.view'), async (req: Request, res: Response) => {
  try {
    const logs = await AccessControlService.listAuditLogs(req.tenantId!);
    return res.json({ success: true, logs });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
