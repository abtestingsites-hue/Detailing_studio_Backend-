import { prisma } from '../prisma';

export interface RequestApprovalParams {
  tenantId: string;
  actionType: 'SEND_COMMUNICATION' | 'STAGE_TRANSITION' | 'REWORK_ORDER' | 'INVOICE_ADJUSTMENT';
  title: string;
  description: string;
  payload: Record<string, any>;
  requestedBy?: string;
}

export class ApprovalService {
  /**
   * Enqueues an action for required human approval
   */
  async requestApproval(params: RequestApprovalParams) {
    return prisma.actionApproval.create({
      data: {
        tenantId: params.tenantId,
        actionType: params.actionType,
        title: params.title,
        description: params.description,
        payload: JSON.stringify(params.payload),
        status: 'PENDING',
        requestedBy: params.requestedBy || 'AI_COPILOT'
      }
    });
  }

  /**
   * Retrieves all pending action approvals for a tenant
   */
  async getPendingApprovals(tenantId: string) {
    return prisma.actionApproval.findMany({
      where: { tenantId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Approves an action and triggers underlying operational execution
   */
  async approveAction(approvalId: string, tenantId: string, approvedBy: string) {
    const item = await prisma.actionApproval.findFirst({
      where: { id: approvalId, tenantId }
    });

    if (!item) {
      throw new Error(`Approval item '${approvalId}' not found for tenant.`);
    }

    if (item.status !== 'PENDING') {
      throw new Error(`Action is already ${item.status}.`);
    }

    const payload = JSON.parse(item.payload);

    // Execute the approved action based on type
    if (item.actionType === 'SEND_COMMUNICATION') {
      await prisma.communicationLog.create({
        data: {
          tenantId,
          recipient: payload.recipient,
          channel: payload.channel || 'WHATSAPP',
          template: payload.template || 'approved_dispatch',
          content: payload.content,
          status: 'SENT',
          relatedId: payload.relatedId || null
        }
      });
    }

    const updated = await prisma.actionApproval.update({
      where: { id: approvalId },
      data: {
        status: 'APPROVED',
        approvedBy,
        approvedAt: new Date()
      }
    });

    // Record audit event
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: approvedBy,
        action: 'APPROVE_ACTION',
        entityType: 'ActionApproval',
        entityId: approvalId,
        details: JSON.stringify({ actionType: item.actionType, title: item.title })
      }
    });

    return { approval: updated, executionResult: { success: true, actionType: item.actionType } };
  }

  /**
   * Rejects an action with reason
   */
  async rejectAction(approvalId: string, tenantId: string, approvedBy: string, reason: string) {
    const item = await prisma.actionApproval.findFirst({
      where: { id: approvalId, tenantId }
    });

    if (!item) {
      throw new Error(`Approval item '${approvalId}' not found.`);
    }

    const updated = await prisma.actionApproval.update({
      where: { id: approvalId },
      data: {
        status: 'REJECTED',
        approvedBy,
        rejectionReason: reason || 'Rejected by studio manager',
        approvedAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: approvedBy,
        action: 'REJECT_ACTION',
        entityType: 'ActionApproval',
        entityId: approvalId,
        details: JSON.stringify({ actionType: item.actionType, reason })
      }
    });

    return updated;
  }
}

export const approvalService = new ApprovalService();

