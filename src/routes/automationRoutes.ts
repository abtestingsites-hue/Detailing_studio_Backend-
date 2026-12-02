import { Router, Request, Response } from 'express';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { automationEngine } from '../services/automationEngine';
import { approvalService } from '../services/approvalService';

const router = Router();

// GET all automations
router.get('/automations', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const automations = await prisma.automationWorkflow.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { executions: true }
        }
      }
    });
    return res.json({ success: true, automations });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// CREATE new workflow
router.post('/automations', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { name, triggerEvent, channel = 'WHATSAPP', templateText, conditionsJson, actionsJson, requiresApproval } = req.body;
    if (!name || !triggerEvent || !templateText) {
      return res.status(400).json({ success: false, error: 'Name, triggerEvent, and templateText are required' });
    }

    const workflow = await prisma.automationWorkflow.create({
      data: {
        tenantId,
        name,
        triggerEvent,
        channel,
        templateText,
        conditionsJson: typeof conditionsJson === 'string' ? conditionsJson : conditionsJson ? JSON.stringify(conditionsJson) : null,
        actionsJson: typeof actionsJson === 'string' ? actionsJson : actionsJson ? JSON.stringify(actionsJson) : null,
        requiresApproval: Boolean(requiresApproval),
        active: true
      }
    });

    return res.status(201).json({ success: true, workflow });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// TOGGLE automation
router.patch('/automations/:id/toggle', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await prisma.automationWorkflow.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ success: false, error: 'Automation not found' });

    const updated = await prisma.automationWorkflow.update({
      where: { id },
      data: { active: !item.active }
    });
    return res.json({ success: true, automation: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET templates library
router.get('/templates', async (_req: Request, res: Response) => {
  try {
    const templates = automationEngine.getTemplateCatalogue();
    return res.json({ success: true, templates });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ACTIVATE a template into tenant workflows
router.post('/templates/activate', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { templateName } = req.body;
    const templates = automationEngine.getTemplateCatalogue();
    const tpl = templates.find((t) => t.name === templateName || t.triggerEvent === templateName);

    if (!tpl) {
      return res.status(404).json({ success: false, error: 'Template not found.' });
    }

    const created = await prisma.automationWorkflow.create({
      data: {
        tenantId,
        name: tpl.name,
        triggerEvent: tpl.triggerEvent,
        channel: tpl.channel,
        templateText: tpl.templateText,
        requiresApproval: tpl.requiresApproval,
        active: true
      }
    });

    return res.status(201).json({ success: true, workflow: created });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET execution history logs
router.get('/executions', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const executions = await automationEngine.getExecutions(tenantId, limit);
    return res.json({ success: true, executions });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET pending human approvals
router.get('/approvals', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approvals = await approvalService.getPendingApprovals(tenantId);
    return res.json({ success: true, approvals });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// APPROVE pending action
router.post('/approvals/:id/approve', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approvedBy = req.user?.id || 'studio-manager';
    const result = await approvalService.approveAction(req.params.id, tenantId, approvedBy);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// REJECT pending action
router.post('/approvals/:id/reject', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const approvedBy = req.user?.id || 'studio-manager';
    const { reason = 'Rejected by studio manager' } = req.body;
    const result = await approvalService.rejectAction(req.params.id, tenantId, approvedBy, reason);
    return res.json({ success: true, approval: result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// TRIGGER manual event into engine (for test or webhook integration)
router.post('/trigger-event', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { triggerEvent, payload = {} } = req.body;
    if (!triggerEvent) return res.status(400).json({ success: false, error: 'triggerEvent is required' });

    const result = await automationEngine.emitEvent(tenantId, triggerEvent, payload);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET communication logs (historical preservation)
router.get('/communications', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { channel } = req.query;
    const where: any = { tenantId };
    if (channel) where.channel = String(channel);

    const logs = await prisma.communicationLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    return res.json(logs);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// TRIGGER manual test communication (historical preservation)
router.post('/communications/send', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { recipient, channel = 'WHATSAPP', template, content, relatedId } = req.body;
    if (!recipient || !content) {
      return res.status(400).json({ error: 'Recipient and content are required' });
    }

    const log = await prisma.communicationLog.create({
      data: {
        tenantId,
        recipient,
        channel,
        template: template || 'manual_dispatch',
        content,
        status: 'SIMULATED',
        relatedId: relatedId || null
      }
    });

    return res.status(201).json(log);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
