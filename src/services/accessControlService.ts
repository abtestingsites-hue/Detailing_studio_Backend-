import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';
import { ensureRbacSeeded, PERMISSION_CATALOG } from './rbacCatalog';

export interface ActorContext {
  id: string;
  email: string;
  name: string;
  role: string;
  hierarchyLevel: number;
  tenantId: string;
  permissions: string[];
  canDelegate?: boolean;
}

export async function logSecurityAudit(params: {
  tenantId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: Record<string, any>;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        userId: params.userId || null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId || null,
        details: JSON.stringify(params.details),
        ipAddress: params.ipAddress || null,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export class AccessControlService {
  /**
   * Computes effective permissions for a user:
   * (Union of RolePermissions) + (UserPermissionOverride GRANT) - (UserPermissionOverride REVOKE)
   */
  static async resolveUserPermissions(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
        permissionOverrides: {
          include: { permission: true },
        },
        branchAccess: {
          include: { branch: { select: { id: true, name: true, code: true } } },
        },
      },
    });

    if (!user) return null;

    const effective = new Set<string>();
    const roleNames: string[] = [];
    let minHierarchyLevel = user.hierarchyLevel || 4;

    for (const ur of user.userRoles) {
      roleNames.push(ur.role.name);
      if (ur.role.hierarchyLevel < minHierarchyLevel) {
        minHierarchyLevel = ur.role.hierarchyLevel;
      }
      for (const rp of ur.role.permissions) {
        effective.add(rp.permission.slug);
      }
    }

    // Apply explicit GRANTs first, then explicit REVOKEs (explicit revocation always wins)
    for (const ov of user.permissionOverrides) {
      if (ov.effect === 'GRANT') effective.add(ov.permission.slug);
    }
    for (const ov of user.permissionOverrides) {
      if (ov.effect === 'REVOKE') effective.delete(ov.permission.slug);
    }

    // Level 1 Super Admin gets full catalog
    if (
      minHierarchyLevel === 1 ||
      user.role === 'PLATFORM_SUPER_ADMIN' ||
      user.role === 'SUPER_ADMIN'
    ) {
      PERMISSION_CATALOG.forEach((p) => effective.add(p.slug));
      minHierarchyLevel = 1;
    }

    const permissions = Array.from(effective);
    const allowedModules = Array.from(
      new Set(
        PERMISSION_CATALOG.filter((p) => effective.has(p.slug)).map((p) => p.module)
      )
    );

    return {
      user,
      roles: roleNames,
      hierarchyLevel: minHierarchyLevel,
      permissions,
      allowedModules,
      allowedBranchIds: user.branchAccess.map((b) => b.branchId),
      branches: user.branchAccess.map((b) => b.branch),
    };
  }

  /**
   * List users, summary metrics, and recent login activity for User & Access Management
   */
  static async listUsersAndStats(tenantId: string) {
    await ensureRbacSeeded(tenantId);

    const [users, roles, branches, recentLogs] = await Promise.all([
      prisma.user.findMany({
        where: { tenantId },
        include: {
          userRoles: {
            include: {
              role: {
                include: { permissions: { include: { permission: true } } },
              },
            },
          },
          permissionOverrides: { include: { permission: true } },
          branchAccess: { include: { branch: { select: { id: true, name: true, code: true } } } },
        },
        orderBy: [{ hierarchyLevel: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.role.findMany({
        where: { tenantId },
        include: { permissions: { include: { permission: true } } },
        orderBy: [{ hierarchyLevel: 'asc' }, { name: 'asc' }],
      }),
      prisma.branch.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      prisma.auditLog.findMany({
        where: { tenantId, action: { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED', 'USER_CREATED', 'USER_SUSPENDED', 'PERMISSION_UPDATED', 'SESSION_REVOKED'] } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    const mappedUsers = users.map((u) => {
      const permSet = new Set<string>();
      u.userRoles.forEach((ur) => ur.role.permissions.forEach((rp) => permSet.add(rp.permission.slug)));
      u.permissionOverrides.forEach((ov) => {
        if (ov.effect === 'GRANT') permSet.add(ov.permission.slug);
      });
      u.permissionOverrides.forEach((ov) => {
        if (ov.effect === 'REVOKE') permSet.delete(ov.permission.slug);
      });
      const modules = Array.from(
        new Set(PERMISSION_CATALOG.filter((p) => permSet.has(p.slug)).map((p) => p.module))
      );

      return {
        id: u.id,
        employeeCode: u.employeeCode,
        name: u.name,
        email: u.email,
        username: u.username,
        phone: u.phone,
        avatar: u.avatar,
        department: u.department,
        designation: u.designation,
        reportingManagerId: u.reportingManagerId,
        role: u.role,
        hierarchyLevel: u.hierarchyLevel,
        active: u.active,
        accountStatus: u.accountStatus,
        canDelegate: u.canDelegate,
        mfaEnabled: u.mfaEnabled,
        lastLoginAt: u.lastLoginAt,
        permissionVersion: u.permissionVersion,
        assignedRoles: u.userRoles.map((ur) => ({ id: ur.role.id, name: ur.role.name })),
        branches: u.branchAccess.map((b) => b.branch),
        branchIds: u.branchAccess.map((b) => b.branchId),
        permissions: Array.from(permSet),
        overrides: u.permissionOverrides.map((o) => ({
          slug: o.permission.slug,
          effect: o.effect,
        })),
        assignedModules: modules,
        createdAt: u.createdAt,
      };
    });

    const deptCounts: Record<string, number> = {};
    const roleCounts: Record<string, number> = {};
    mappedUsers.forEach((u) => {
      const d = u.department || 'Unassigned';
      deptCounts[d] = (deptCounts[d] || 0) + 1;
      roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
    });

    const stats = {
      totalUsers: mappedUsers.length,
      activeUsers: mappedUsers.filter((u) => u.accountStatus === 'ACTIVE' && u.active).length,
      inactiveUsers: mappedUsers.filter((u) => u.accountStatus === 'INACTIVE' || !u.active).length,
      pendingInvitations: mappedUsers.filter((u) => u.accountStatus === 'PENDING_INVITE').length,
      suspendedAccounts: mappedUsers.filter((u) => u.accountStatus === 'SUSPENDED').length,
      departmentBreakdown: deptCounts,
      roleBreakdown: roleCounts,
    };

    return {
      stats,
      users: mappedUsers,
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        hierarchyLevel: r.hierarchyLevel,
        department: r.department,
        isSystem: r.isSystem,
        isTemplate: r.isTemplate,
        permissions: r.permissions.map((p) => p.permission.slug),
      })),
      branches,
      permissionCatalog: PERMISSION_CATALOG,
      recentLogs,
    };
  }

  /**
   * Validates that actor can assign target hierarchy level & permission slugs (Delegation Ceiling)
   */
  private static validateDelegation(
    actor: ActorContext,
    targetHierarchyLevel: number,
    requestedPermissionSlugs: string[]
  ) {
    const isSuperAdmin =
      actor.hierarchyLevel === 1 ||
      actor.role === 'PLATFORM_SUPER_ADMIN' ||
      actor.role === 'SUPER_ADMIN';

    if (isSuperAdmin) return;

    // Non-SuperAdmin cannot create/promote anyone to Level 1 or higher/equal authority if below Level 2
    if (targetHierarchyLevel <= 1) {
      throw new Error('Forbidden: Only Super Admin can assign platform-level authority.');
    }
    if (actor.hierarchyLevel >= 3 && !actor.canDelegate) {
      throw new Error('Forbidden: You do not have permission-delegation privileges.');
    }
    if (actor.hierarchyLevel >= 3 && targetHierarchyLevel <= actor.hierarchyLevel) {
      throw new Error('Forbidden: Cannot assign a role equal to or higher than your own hierarchy level.');
    }

    // Studio Admin / Delegating Manager cannot assign permissions they do not possess
    const actorPermSet = new Set(actor.permissions);
    const unauthorized = requestedPermissionSlugs.filter((slug) => !actorPermSet.has(slug));
    if (unauthorized.length > 0) {
      throw new Error(
        `Delegation Violation: You cannot grant permissions outside your delegated scope (${unauthorized.slice(0, 3).join(', ')})`
      );
    }
  }

  /**
   * Create Employee Login Account with Secure Invitation Workflow
   */
  static async createUserAccount(
    actor: ActorContext,
    tenantId: string,
    input: {
      name: string;
      email: string;
      username?: string;
      employeeCode?: string;
      phone?: string;
      department?: string;
      designation?: string;
      reportingManagerId?: string;
      roleId?: string;
      roleName?: string;
      branchIds?: string[];
      grantedPermissions?: string[];
      revokedPermissions?: string[];
      initialPassword?: string;
      canDelegate?: boolean;
      sendInvite?: boolean;
    },
    ipAddress?: string
  ) {
    await ensureRbacSeeded(tenantId);

    const email = input.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({
      where: { tenantId_email: { tenantId, email } },
    });
    if (existing) throw new Error(`A user account with email "${email}" already exists.`);

    // Resolve Role
    const role = input.roleId
      ? await prisma.role.findFirst({
          where: { id: input.roleId, tenantId },
          include: { permissions: { include: { permission: true } } },
        })
      : input.roleName
      ? await prisma.role.findFirst({
          where: { name: input.roleName, tenantId },
          include: { permissions: { include: { permission: true } } },
        })
      : null;

    if (!role) throw new Error('Valid role assignment is required.');

    const rolePermSlugs = role.permissions.map((rp) => rp.permission.slug);
    const allRequestedGrants = Array.from(
      new Set([...rolePermSlugs, ...(input.grantedPermissions || [])])
    );

    // Enforce Delegation Ceiling
    this.validateDelegation(actor, role.hierarchyLevel, allRequestedGrants);

    const inviteToken = crypto.randomBytes(24).toString('hex');
    const inviteExpiresAt = new Date(Date.now() + 72 * 3600 * 1000);

    // Never store plaintext password; hash initialPassword or random high-entropy secret
    const rawSecret = input.initialPassword || crypto.randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(rawSecret, 10);
    const accountStatus = input.initialPassword ? 'ACTIVE' : 'PENDING_INVITE';

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          tenantId,
          email,
          username: input.username?.trim() || email.split('@')[0],
          employeeCode: input.employeeCode?.trim() || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
          passwordHash,
          name: input.name.trim(),
          role: role.name,
          hierarchyLevel: role.hierarchyLevel,
          department: input.department || role.department || 'OPERATIONS',
          designation: input.designation || role.name.replace(/_/g, ' '),
          reportingManagerId: input.reportingManagerId || null,
          phone: input.phone || null,
          active: true,
          accountStatus,
          canDelegate: Boolean(input.canDelegate) && role.hierarchyLevel <= 3,
          inviteToken: accountStatus === 'PENDING_INVITE' ? inviteToken : null,
          inviteExpiresAt: accountStatus === 'PENDING_INVITE' ? inviteExpiresAt : null,
        },
      });

      await tx.userRole.create({
        data: { userId: created.id, roleId: role.id },
      });

      if (input.branchIds && input.branchIds.length > 0) {
        await tx.userBranchAccess.createMany({
          data: input.branchIds.map((branchId) => ({ userId: created.id, branchId })),
          skipDuplicates: true,
        });
      }

      // Apply explicit permission overrides
      const allPerms = await tx.permission.findMany();
      const permIdBySlug = new Map(allPerms.map((p) => [p.slug, p.id]));

      const overrides: Array<{ userId: string; permissionId: string; effect: string; grantedBy: string }> = [];
      for (const slug of input.grantedPermissions || []) {
        const pid = permIdBySlug.get(slug);
        if (pid && !rolePermSlugs.includes(slug)) {
          overrides.push({ userId: created.id, permissionId: pid, effect: 'GRANT', grantedBy: actor.id });
        }
      }
      for (const slug of input.revokedPermissions || []) {
        const pid = permIdBySlug.get(slug);
        if (pid) {
          overrides.push({ userId: created.id, permissionId: pid, effect: 'REVOKE', grantedBy: actor.id });
        }
      }
      if (overrides.length > 0) {
        await tx.userPermissionOverride.createMany({ data: overrides });
      }

      return created;
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user.id,
      details: {
        actorEmail: actor.email,
        targetEmail: user.email,
        assignedRole: role.name,
        branchIds: input.branchIds || [],
        accountStatus,
      },
      ipAddress,
    });

    return {
      user,
      inviteUrl: accountStatus === 'PENDING_INVITE' ? `/activate-account?token=${inviteToken}` : null,
      inviteToken: accountStatus === 'PENDING_INVITE' ? inviteToken : null,
    };
  }

  /**
   * Employee accepts invitation and sets their own password
   */
  static async acceptInvitation(token: string, newPassword: string) {
    if (!token || !newPassword || newPassword.length < 8) {
      throw new Error('Valid invitation token and password (minimum 8 characters) are required.');
    }

    const user = await prisma.user.findUnique({ where: { inviteToken: token } });
    if (!user) throw new Error('Invalid or already used invitation link.');
    if (user.inviteExpiresAt && user.inviteExpiresAt < new Date()) {
      throw new Error('Invitation link has expired. Ask your administrator to resend.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        accountStatus: 'ACTIVE',
        active: true,
        inviteToken: null,
        inviteExpiresAt: null,
        permissionVersion: { increment: 1 },
      },
    });

    await logSecurityAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'INVITE_ACCEPTED',
      entityType: 'User',
      entityId: user.id,
      details: { email: user.email },
    });

    return { success: true, email: updated.email };
  }

  /**
   * Update User Role, Granular Permission Overrides, and Branch Access
   */
  static async updateUserAccess(
    actor: ActorContext,
    tenantId: string,
    targetUserId: string,
    input: {
      name?: string;
      phone?: string;
      department?: string;
      designation?: string;
      roleId?: string;
      branchIds?: string[];
      grantedPermissions?: string[];
      revokedPermissions?: string[];
      canDelegate?: boolean;
    },
    ipAddress?: string
  ) {
    if (actor.id === targetUserId && (input.roleId || input.grantedPermissions || input.revokedPermissions)) {
      throw new Error('Security Policy: Users cannot modify their own role or privilege level.');
    }

    const target = await prisma.user.findFirst({
      where: { id: targetUserId, tenantId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!target) throw new Error('Target user not found in this studio.');

    let rolePermSlugs: string[] = [];
    let nextLevel = target.hierarchyLevel;
    let nextRoleName = target.role;

    if (input.roleId) {
      const role = await prisma.role.findFirst({
        where: { id: input.roleId, tenantId },
        include: { permissions: { include: { permission: true } } },
      });
      if (!role) throw new Error('Selected role not found.');
      rolePermSlugs = role.permissions.map((rp) => rp.permission.slug);
      nextLevel = role.hierarchyLevel;
      nextRoleName = role.name;
    }

    const allRequestedGrants = Array.from(
      new Set([...rolePermSlugs, ...(input.grantedPermissions || [])])
    );
    this.validateDelegation(actor, nextLevel, allRequestedGrants);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          name: input.name ?? target.name,
          phone: input.phone !== undefined ? input.phone : target.phone,
          department: input.department !== undefined ? input.department : target.department,
          designation: input.designation !== undefined ? input.designation : target.designation,
          role: nextRoleName,
          hierarchyLevel: nextLevel,
          canDelegate: input.canDelegate !== undefined ? input.canDelegate : target.canDelegate,
          permissionVersion: { increment: 1 },
        },
      });

      if (input.roleId) {
        await tx.userRole.deleteMany({ where: { userId: targetUserId } });
        await tx.userRole.create({ data: { userId: targetUserId, roleId: input.roleId } });
      }

      if (input.branchIds !== undefined) {
        await tx.userBranchAccess.deleteMany({ where: { userId: targetUserId } });
        if (input.branchIds.length > 0) {
          await tx.userBranchAccess.createMany({
            data: input.branchIds.map((branchId) => ({ userId: targetUserId, branchId })),
            skipDuplicates: true,
          });
        }
      }

      if (input.grantedPermissions !== undefined || input.revokedPermissions !== undefined) {
        await tx.userPermissionOverride.deleteMany({ where: { userId: targetUserId } });
        const allPerms = await tx.permission.findMany();
        const permIdBySlug = new Map(allPerms.map((p) => [p.slug, p.id]));
        const overrides: Array<{ userId: string; permissionId: string; effect: string; grantedBy: string }> = [];

        for (const slug of input.grantedPermissions || []) {
          const pid = permIdBySlug.get(slug);
          if (pid && !rolePermSlugs.includes(slug)) {
            overrides.push({ userId: targetUserId, permissionId: pid, effect: 'GRANT', grantedBy: actor.id });
          }
        }
        for (const slug of input.revokedPermissions || []) {
          const pid = permIdBySlug.get(slug);
          if (pid) {
            overrides.push({ userId: targetUserId, permissionId: pid, effect: 'REVOKE', grantedBy: actor.id });
          }
        }
        if (overrides.length > 0) {
          await tx.userPermissionOverride.createMany({ data: overrides });
        }
      }
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: 'PERMISSION_UPDATED',
      entityType: 'User',
      entityId: targetUserId,
      details: {
        actorEmail: actor.email,
        targetEmail: target.email,
        previousRole: target.role,
        newRole: nextRoleName,
        branchIds: input.branchIds,
        grantedOverrides: input.grantedPermissions?.length || 0,
        revokedOverrides: input.revokedPermissions?.length || 0,
      },
      ipAddress,
    });

    return this.resolveUserPermissions(targetUserId);
  }

  /**
   * Suspend / Reactivate / Revoke Sessions
   */
  static async setAccountStatus(
    actor: ActorContext,
    tenantId: string,
    targetUserId: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE',
    ipAddress?: string
  ) {
    if (actor.id === targetUserId) {
      throw new Error('You cannot suspend or deactivate your own account.');
    }

    const target = await prisma.user.findFirst({ where: { id: targetUserId, tenantId } });
    if (!target) throw new Error('User not found');
    if (target.hierarchyLevel <= 1 && actor.hierarchyLevel > 1) {
      throw new Error('Forbidden: Cannot modify a Super Admin account.');
    }

    const isActive = status === 'ACTIVE';
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          active: isActive,
          accountStatus: status,
          permissionVersion: { increment: 1 },
        },
      });
      if (!isActive) {
        await tx.userSession.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      entityType: 'User',
      entityId: targetUserId,
      details: { previousStatus: target.accountStatus, newStatus: status, targetEmail: target.email },
      ipAddress,
    });

    return { success: true, status };
  }

  static async revokeSessions(actor: ActorContext, tenantId: string, targetUserId: string, ipAddress?: string) {
    const target = await prisma.user.findFirst({ where: { id: targetUserId, tenantId } });
    if (!target) throw new Error('User not found');

    const res = await prisma.$transaction(async (tx) => {
      const updated = await tx.userSession.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.update({
        where: { id: targetUserId },
        data: { permissionVersion: { increment: 1 } },
      });
      return updated;
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: 'SESSION_REVOKED',
      entityType: 'User',
      entityId: targetUserId,
      details: { targetEmail: target.email, sessionsRevoked: res.count },
      ipAddress,
    });

    return { success: true, revokedCount: res.count };
  }

  static async generateCredentialReset(actor: ActorContext, tenantId: string, targetUserId: string, ipAddress?: string) {
    const target = await prisma.user.findFirst({ where: { id: targetUserId, tenantId } });
    if (!target) throw new Error('User not found');

    const inviteToken = crypto.randomBytes(24).toString('hex');
    await prisma.user.update({
      where: { id: targetUserId },
      data: {
        inviteToken,
        inviteExpiresAt: new Date(Date.now() + 48 * 3600 * 1000),
        permissionVersion: { increment: 1 },
      },
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: 'PASSWORD_RESET_ISSUED',
      entityType: 'User',
      entityId: targetUserId,
      details: { targetEmail: target.email },
      ipAddress,
    });

    return { success: true, resetUrl: `/activate-account?token=${inviteToken}`, token: inviteToken };
  }

  /**
   * Create Custom Role within actor's delegated scope
   */
  static async createCustomRole(
    actor: ActorContext,
    tenantId: string,
    input: { name: string; description?: string; department?: string; hierarchyLevel?: number; permissions: string[] },
    ipAddress?: string
  ) {
    const level = input.hierarchyLevel || 4;
    this.validateDelegation(actor, level, input.permissions);

    const cleanName = input.name.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await prisma.role.findUnique({ where: { tenantId_name: { tenantId, name: cleanName } } });
    if (existing) throw new Error(`Role "${cleanName}" already exists.`);

    const perms = await prisma.permission.findMany({ where: { slug: { in: input.permissions } } });
    const role = await prisma.role.create({
      data: {
        tenantId,
        name: cleanName,
        description: input.description || 'Custom Studio Role',
        hierarchyLevel: level,
        department: input.department || 'CUSTOM',
        isSystem: false,
        isTemplate: false,
        permissions: {
          create: perms.map((p) => ({ permissionId: p.id })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });

    await logSecurityAudit({
      tenantId,
      userId: actor.id,
      action: 'CUSTOM_ROLE_CREATED',
      entityType: 'Role',
      entityId: role.id,
      details: { roleName: cleanName, permissionsCount: perms.length },
      ipAddress,
    });

    return role;
  }

  static async listAuditLogs(tenantId: string, limit = 100) {
    return prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
