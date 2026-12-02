import { prisma } from '../prisma';
import crypto from 'crypto';
import { approvalService } from './approvalService';

export interface WorkflowCondition {
  field: string;
  operator: 'equals' | 'greater_than' | 'less_than' | 'contains';
  value: any;
}

export interface WorkflowAction {
  type: 'CREATE_TASK' | 'NOTIFY_EMPLOYEE' | 'SEND_COMMUNICATION' | 'DRAFT_MESSAGE';
  params: Record<string, any>;
}

export class AutomationEngine {
  private recentEventFingerprints = new Set<string>();

  /**
   * Dispatches business lifecycle events to matching active workflows
   */
  async emitEvent(tenantId: string, triggerEvent: string, payload: Record<string, any>) {
    if (!tenantId) return { triggered: 0, executions: [] };

    // Idempotency deduplication check (5-minute bucket)
    const entityId = payload.id || payload.jobCardNumber || payload.invoiceNumber || payload.leadId || 'general';
    const timeBucket = Math.floor(Date.now() / (5 * 60 * 1000));
    const fingerprint = `${tenantId}:${triggerEvent}:${entityId}:${timeBucket}`;

    if (this.recentEventFingerprints.has(fingerprint)) {
      return { triggered: 0, executions: [], deduplicated: true };
    }
    this.recentEventFingerprints.add(fingerprint);

    // Auto-clean fingerprint memory
    if (this.recentEventFingerprints.size > 2000) {
      this.recentEventFingerprints.clear();
    }

    // Match active workflows
    const workflows = await prisma.automationWorkflow.findMany({
      where: {
        tenantId,
        triggerEvent,
        active: true
      }
    });

    const executionResults = [];

    for (const wf of workflows) {
      // Evaluate conditions
      const matchesConditions = this.evaluateConditions(wf.conditionsJson, payload);
      if (!matchesConditions) continue;

      if (wf.requiresApproval) {
        // Enqueue human approval
        const approval = await approvalService.requestApproval({
          tenantId,
          actionType: 'SEND_COMMUNICATION',
          title: `Automated Action: ${wf.name}`,
          description: `Triggered by event '${triggerEvent}' on entity '${entityId}'`,
          payload: {
            workflowId: wf.id,
            channel: wf.channel,
            recipient: payload.customerPhone || payload.phone || '+91 98765 00000',
            content: this.interpolateTemplate(wf.templateText, payload),
            relatedId: entityId
          },
          requestedBy: 'AUTOMATION_ENGINE'
        });

        const execution = await prisma.automationExecution.create({
          data: {
            tenantId,
            workflowId: wf.id,
            triggerEvent,
            status: 'PENDING_APPROVAL',
            stepLogs: JSON.stringify([
              { step: 'TRIGGER_RECEIVED', triggerEvent, payload },
              { step: 'CONDITIONS_EVALUATED', matched: true },
              { step: 'APPROVAL_ENQUEUED', approvalId: approval.id }
            ]),
            idempotencyKey: fingerprint
          }
        });

        executionResults.push(execution);
      } else {
        // Direct automated execution
        const executedSteps = [];
        executedSteps.push({ step: 'TRIGGER_RECEIVED', triggerEvent, payload });
        executedSteps.push({ step: 'CONDITIONS_EVALUATED', matched: true });

        // Parse action steps or execute template communication
        const recipient = payload.customerPhone || payload.phone || '+91 98765 00000';
        const renderedMessage = this.interpolateTemplate(wf.templateText, payload);

        await prisma.communicationLog.create({
          data: {
            tenantId,
            recipient,
            channel: wf.channel,
            template: wf.name,
            content: renderedMessage,
            status: 'SENT',
            relatedId: String(entityId)
          }
        });

        executedSteps.push({ step: 'COMMUNICATION_DISPATCHED', channel: wf.channel, recipient });

        // If trigger is QC_FAILED, create rework task
        if (triggerEvent === 'QC_FAILED') {
          const jobCard = await prisma.jobCard.findFirst({
            where: { tenantId, id: String(payload.jobCardId || entityId) }
          });
          if (jobCard) {
            await prisma.task.create({
              data: {
                jobCardId: jobCard.id,
                title: `Rework Required: ${jobCard.jobCardNumber}`,
                assignedTo: jobCard.technicians || 'Senior Technician',
                status: 'PENDING',
                priority: 'URGENT'
              }
            });
            executedSteps.push({ step: 'REWORK_TASK_CREATED', jobCardNumber: jobCard.jobCardNumber });
          }
        }

        const execution = await prisma.automationExecution.create({
          data: {
            tenantId,
            workflowId: wf.id,
            triggerEvent,
            status: 'COMPLETED',
            stepLogs: JSON.stringify(executedSteps),
            idempotencyKey: fingerprint
          }
        });

        executionResults.push(execution);
      }
    }

    return { triggered: executionResults.length, executions: executionResults };
  }

  /**
   * Evaluates JSON conditions array against payload
   */
  private evaluateConditions(conditionsJson: string | null, payload: Record<string, any>): boolean {
    if (!conditionsJson) return true;
    try {
      const conditions: WorkflowCondition[] = JSON.parse(conditionsJson);
      for (const cond of conditions) {
        const actualValue = payload[cond.field];
        if (cond.operator === 'equals' && actualValue !== cond.value) return false;
        if (cond.operator === 'greater_than' && Number(actualValue) <= Number(cond.value)) return false;
        if (cond.operator === 'less_than' && Number(actualValue) >= Number(cond.value)) return false;
        if (cond.operator === 'contains' && !String(actualValue).toLowerCase().includes(String(cond.value).toLowerCase())) return false;
      }
      return true;
    } catch {
      return true;
    }
  }

  /**
   * Replaces dynamic tokens {customerName}, {vehicleModel}, etc.
   */
  private interpolateTemplate(template: string, payload: Record<string, any>): string {
    let text = template;
    for (const [key, val] of Object.entries(payload)) {
      if (typeof val === 'string' || typeof val === 'number') {
        text = text.replace(new RegExp(`{${key}}`, 'g'), String(val));
      }
    }
    return text;
  }

  /**
   * Retrieves execution history
   */
  async getExecutions(tenantId: string, limit: number = 50) {
    return prisma.automationExecution.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { workflow: true }
    });
  }

  /**
   * Practical automotive workflow templates (Templates A - H)
   */
  getTemplateCatalogue() {
    return [
      {
        name: 'Template A: New Lead Instant Follow-up',
        triggerEvent: 'NEW_LEAD',
        channel: 'WHATSAPP',
        templateText: 'Hello {customerName}! Thank you for inquiring with AutoStudio. We received your request for {requiredService} on your {vehicleModel}. When would be a great time for your studio inspection?',
        requiresApproval: false
      },
      {
        name: 'Template B: Quotation Follow-up Reminder',
        triggerEvent: 'QUOTATION_PENDING',
        channel: 'WHATSAPP',
        templateText: 'Hi {customerName}, your custom detailing proposal #{quotationNumber} is ready for review. Approve online to lock your studio bay reservation: {portalUrl}',
        requiresApproval: true
      },
      {
        name: 'Template C: Workshop Floor Delay Alert',
        triggerEvent: 'JOB_DELAYED',
        channel: 'IN_APP',
        templateText: 'URGENT: Vehicle {registrationNumber} ({vehicleModel}) has exceeded expected stage completion time. Bay Advisor notified for immediate rescheduling.',
        requiresApproval: false
      },
      {
        name: 'Template D: Quality Control Rework Protocol',
        triggerEvent: 'QC_FAILED',
        channel: 'IN_APP',
        templateText: 'QC Check Failed on Job Card #{jobCardNumber}. Vehicle routed to REWORK_REQUIRED. Immediate rectification task assigned.',
        requiresApproval: false
      },
      {
        name: 'Template E: Vehicle Ready for Delivery',
        triggerEvent: 'VEHICLE_READY_FOR_DELIVERY',
        channel: 'WHATSAPP',
        templateText: 'Congratulations {customerName}! Your {vehicleModel} has passed final quality inspection and is gleaming ready for delivery at AutoStudio. View completion photos: {portalUrl}',
        requiresApproval: false
      },
      {
        name: 'Template F: Invoice Payment Reminder',
        triggerEvent: 'PAYMENT_OVERDUE',
        channel: 'WHATSAPP',
        templateText: 'Dear {customerName}, friendly reminder that invoice #{invoiceNumber} for your {vehicleModel} has a pending balance of ₹{balanceDue}. Pay online via UPI or Card.',
        requiresApproval: true
      },
      {
        name: 'Template G: Material Reorder Safety Alert',
        triggerEvent: 'INVENTORY_LOW',
        channel: 'IN_APP',
        templateText: 'Material Alert: Stock level for {productName} has dropped below minimum threshold ({stockQuantity} remaining). Reorder PO recommended.',
        requiresApproval: false
      },
      {
        name: 'Template H: Daily Studio Performance Digest',
        triggerEvent: 'SCHEDULED_DAILY_SUMMARY',
        channel: 'EMAIL',
        templateText: 'AutoStudio Daily Performance Digest: Total Revenue Realized: ₹{totalRevenue}. Active Bay Projects: {activeJobs}. Technicians on Floor: {staffCount}.',
        requiresApproval: false
      }
    ];
  }
}

export const automationEngine = new AutomationEngine();
