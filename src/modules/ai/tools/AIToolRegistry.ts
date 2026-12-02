import { prisma } from '../../../prisma';
import { AIToolDefinition } from '../providers/AIProvider';
import { FinanceService } from '../../../services/financeService';

export interface ToolExecutionContext {
  tenantId: string;
  userId?: string;
  userRole?: string;
}

export interface ToolExecutionResult {
  toolName: string;
  success: boolean;
  data: any;
  summaryText: string;
  error?: string;
}

export type ToolHandler = (args: Record<string, any>, context: ToolExecutionContext) => Promise<ToolExecutionResult>;

export class AIToolRegistry {
  private tools = new Map<string, { definition: AIToolDefinition; handler: ToolHandler; requiredRole?: string[] }>();

  constructor() {
    this.registerBuiltInTools();
  }

  registerTool(definition: AIToolDefinition, handler: ToolHandler, requiredRole?: string[]) {
    this.tools.set(definition.name, { definition, handler, requiredRole });
  }

  getToolDefinitions(): AIToolDefinition[] {
    return Array.from(this.tools.values()).map((t) => t.definition);
  }

  async executeTool(name: string, args: Record<string, any>, context: ToolExecutionContext): Promise<ToolExecutionResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        toolName: name,
        success: false,
        data: null,
        summaryText: `Error: Unknown tool '${name}' requested by AI Copilot.`,
        error: 'TOOL_NOT_FOUND'
      };
    }

    if (!context.tenantId) {
      return {
        toolName: name,
        success: false,
        data: null,
        summaryText: 'Security Violation: Tool execution requires an active tenant context.',
        error: 'TENANT_CONTEXT_MISSING'
      };
    }

    // Role check if tool restricts access
    if (tool.requiredRole && context.userRole) {
      if (!tool.requiredRole.includes(context.userRole) && context.userRole !== 'OWNER' && context.userRole !== 'ADMIN' && context.userRole !== 'PLATFORM_SUPER_ADMIN') {
        return {
          toolName: name,
          success: false,
          data: null,
          summaryText: `Access Denied: Your role (${context.userRole}) lacks authorization to run '${name}'.`,
          error: 'FORBIDDEN_TOOL_ACCESS'
        };
      }
    }

    try {
      return await tool.handler(args, context);
    } catch (err: any) {
      return {
        toolName: name,
        success: false,
        data: null,
        summaryText: `Execution Error in tool '${name}': ${err.message}`,
        error: err.message
      };
    }
  }

  private registerBuiltInTools() {
    // 1. get_workshop_status
    this.registerTool(
      {
        name: 'get_workshop_status',
        description: 'Retrieves current active vehicle job cards across workshop floor bays and stages.',
        parameters: {
          type: 'object',
          properties: {
            stage: { type: 'string', description: 'Filter by specific stage (e.g. IN_PROGRESS, QUALITY_CHECK)' }
          }
        }
      },
      async (args, ctx) => {
        const where: any = {
          tenantId: ctx.tenantId,
          NOT: { status: { in: ['READY_FOR_DELIVERY', 'DELIVERED'] } }
        };
        if (args.stage) where.status = args.stage;

        const jobs = await prisma.jobCard.findMany({
          where,
          include: { vehicle: true, customer: true },
          orderBy: { startDate: 'asc' }
        });

        const summary = jobs.length === 0
          ? 'There are currently no active projects on the workshop floor.'
          : `There are currently **${jobs.length} active vehicle project(s)** on the floor:\n` +
          jobs.map((j) => `• **${j.jobCardNumber}**: ${j.vehicle.brand} ${j.vehicle.model} (${j.vehicle.registrationNumber}) — *${j.status.replace(/_/g, ' ')}* (Advisor: ${j.serviceAdvisor})`).join('\n');

        return { toolName: 'get_workshop_status', success: true, data: jobs, summaryText: summary };
      }
    );

    // 2. get_delayed_jobs
    this.registerTool(
      {
        name: 'get_delayed_jobs',
        description: 'Finds vehicles that have exceeded their scheduled customer delivery deadlines.',
        parameters: { type: 'object', properties: {} }
      },
      async (_, ctx) => {
        const now = new Date();
        const delayed = await prisma.jobCard.findMany({
          where: {
            tenantId: ctx.tenantId,
            NOT: { status: { in: ['READY_FOR_DELIVERY', 'DELIVERED'] } },
            estimatedDeliveryDate: { lt: now }
          },
          include: { vehicle: true, customer: true }
        });

        const summary = delayed.length === 0
          ? 'Great news! All active workshop jobs are on track; zero delayed vehicles.'
          : `⚠️ Attention: **${delayed.length} vehicle(s) are delayed past committed delivery dates**:\n` +
          delayed.map((j) => `• **${j.vehicle.brand} ${j.vehicle.model}** (${j.vehicle.registrationNumber}): Due on ${new Date(j.estimatedDeliveryDate).toLocaleDateString()}. Customer: ${j.customer.name} (${j.customer.phone}). Current Stage: ${j.status.replace(/_/g, ' ')}`).join('\n');

        return { toolName: 'get_delayed_jobs', success: true, data: delayed, summaryText: summary };
      }
    );

    // 3. get_revenue_summary
    this.registerTool(
      {
        name: 'get_revenue_summary',
        description: 'Calculates realized payments, operational expenses, and net margin for the studio.',
        parameters: {
          type: 'object',
          properties: {
            timeRange: { type: 'string', description: 'month, year, all', enum: ['month', 'year', 'all'] }
          }
        }
      },
      async (_, ctx) => {
        const finMetrics = await FinanceService.calculateFinancialMetrics(ctx.tenantId);
        const totalRevenue = finMetrics.totalRevenue;
        const totalExpenses = finMetrics.totalExpenses;
        const netProfit = finMetrics.netProfit;
        const margin = finMetrics.operatingMarginPercent;

        const summary = `📊 **Studio Financial Snapshot**:\n` +
          `• Total Invoiced: **₹${finMetrics.totalInvoiceValue.toLocaleString('en-IN')}**\n` +
          `• Total Realized Revenue: **₹${totalRevenue.toLocaleString('en-IN')}**\n` +
          `• Outstanding Receivables: **₹${finMetrics.outstandingReceivables.toLocaleString('en-IN')}**\n` +
          `• Operational Expenses: **₹${totalExpenses.toLocaleString('en-IN')}**\n` +
          `• Net Operational Profit: **₹${netProfit.toLocaleString('en-IN')}** (${margin}% profit margin).`;

        return {
          toolName: 'get_revenue_summary',
          success: true,
          data: { totalRevenue, totalExpenses, netProfit, margin, totalInvoiceValue: finMetrics.totalInvoiceValue, outstandingReceivables: finMetrics.outstandingReceivables },
          summaryText: summary
        };
      },
      ['OWNER', 'ADMIN', 'BRANCH_MANAGER']
    );

    // 4. get_outstanding_payments
    this.registerTool(
      {
        name: 'get_outstanding_payments',
        description: 'Lists all customer invoices with pending balance due.',
        parameters: { type: 'object', properties: {} }
      },
      async (_, ctx) => {
        const invoices = await prisma.invoice.findMany({
          where: { tenantId: ctx.tenantId, balanceDue: { gt: 0 } },
          include: { customer: true, jobCard: { include: { vehicle: true } } }
        });

        const totalDue = invoices.reduce((acc, i) => acc + Number(i.balanceDue), 0);
        const summary = invoices.length === 0
          ? 'Outstanding balance is ₹0. All customer invoices are fully settled.'
          : `There is **₹${totalDue.toLocaleString('en-IN')} pending collection** across **${invoices.length} invoices**:\n` +
          invoices.map((i) => `• Invoice **${i.invoiceNumber}**: ${i.customer.name} — Balance Due: ₹${Number(i.balanceDue).toLocaleString('en-IN')} (Total: ₹${Number(i.totalAmount).toLocaleString('en-IN')})`).join('\n');

        return { toolName: 'get_outstanding_payments', success: true, data: invoices, summaryText: summary };
      }
    );

    // 5. get_inventory_status
    this.registerTool(
      {
        name: 'get_inventory_status',
        description: 'Audits material stocks, highlighting depleted items below minimum threshold.',
        parameters: {
          type: 'object',
          properties: {
            onlyLowStock: { type: 'boolean', description: 'Filter only low stock items' }
          }
        }
      },
      async (args, ctx) => {
        const products = await prisma.product.findMany({ where: { tenantId: ctx.tenantId } });
        const lowStock = products.filter((p) => Number(p.stockQuantity) <= Number(p.minStockLevel));
        const returned = args.onlyLowStock ? lowStock : products;

        const summary = lowStock.length === 0
          ? 'All inventory items are well above safety reorder thresholds.'
          : `⚠️ **${lowStock.length} materials are currently below minimum stock levels**:\n` +
          lowStock.map((p) => `• **${p.name}** (${p.sku}): **${Number(p.stockQuantity)} ${p.unit}** remaining (Minimum: ${Number(p.minStockLevel)} ${p.unit})`).join('\n') +
          `\n\nRecommendation: Trigger purchase orders for PPF rolls and Ceramic base coats immediately.`;

        return { toolName: 'get_inventory_status', success: true, data: returned, summaryText: summary };
      }
    );

    // 6. get_lead_pipeline
    this.registerTool(
      {
        name: 'get_lead_pipeline',
        description: 'Analyzes CRM leads pipeline, inquiries, and conversion status.',
        parameters: { type: 'object', properties: {} }
      },
      async (_, ctx) => {
        const leads = await prisma.lead.findMany({ where: { tenantId: ctx.tenantId } });
        const byStatus: Record<string, number> = {};
        for (const l of leads) {
          byStatus[l.status] = (byStatus[l.status] || 0) + 1;
        }

        const summary = `🎯 **CRM Pipeline Status**:\n` +
          `• Total Inquiries: **${leads.length}**\n` +
          `• New Inquiries: **${byStatus['NEW'] || 0}**\n` +
          `• Contacted: **${byStatus['CONTACTED'] || 0}**\n` +
          `• Quotations Sent: **${byStatus['QUOTE_SENT'] || 0}**\n` +
          `• Deals Won: **${byStatus['WON'] || 0}**`;

        return { toolName: 'get_lead_pipeline', success: true, data: { total: leads.length, byStatus }, summaryText: summary };
      }
    );

    // 7. get_customer_history
    this.registerTool(
      {
        name: 'get_customer_history',
        description: 'Looks up a customer profile, their vehicle garage, and historical detailing job cards.',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Customer phone, email, or name' }
          },
          required: ['query']
        }
      },
      async (args, ctx) => {
        const customer = await prisma.customer.findFirst({
          where: {
            tenantId: ctx.tenantId,
            OR: [
              { phone: { contains: args.query } },
              { email: { contains: args.query, mode: 'insensitive' } },
              { name: { contains: args.query, mode: 'insensitive' } }
            ]
          },
          include: { vehicles: true, jobCards: { include: { vehicle: true } } }
        });

        if (!customer) {
          return {
            toolName: 'get_customer_history',
            success: true,
            data: null,
            summaryText: `No customer records found matching '${args.query}'.`
          };
        }

        const summary = `👤 **Customer Profile: ${customer.name}**\n` +
          `• Phone: ${customer.phone} | Email: ${customer.email || 'N/A'}\n` +
          `• Garage Fleet: ${customer.vehicles.map((v) => `${v.brand} ${v.model} (${v.registrationNumber})`).join(', ') || 'No vehicles'}\n` +
          `• Historical Workshop Visits: ${customer.jobCards.length} completed/active job(s).`;

        return { toolName: 'get_customer_history', success: true, data: customer, summaryText: summary };
      }
    );

    // 8. get_staff_workload
    this.registerTool(
      {
        name: 'get_staff_workload',
        description: 'Lists technicians and active vehicle assignment counts.',
        parameters: { type: 'object', properties: {} }
      },
      async (_, ctx) => {
        const employees = await prisma.employee.findMany({ where: { tenantId: ctx.tenantId } });
        const activeJobs = await prisma.jobCard.findMany({
          where: {
            tenantId: ctx.tenantId,
            NOT: { status: { in: ['READY_FOR_DELIVERY', 'DELIVERED'] } }
          }
        });

        const summary = `👷 **Workshop Staff Workload**:\n` +
          `• Total Technicians & Advisors: **${employees.length}**\n` +
          `• Active Floor Projects: **${activeJobs.length}**\n` +
          `Average Load: ${(activeJobs.length / Math.max(1, employees.length)).toFixed(1)} vehicles/technician.`;

        return { toolName: 'get_staff_workload', success: true, data: { employees, activeJobs: activeJobs.length }, summaryText: summary };
      }
    );

    // 9. get_quotation_summary
    this.registerTool(
      {
        name: 'get_quotation_summary',
        description: 'Audits quotation status and conversion velocity.',
        parameters: { type: 'object', properties: {} }
      },
      async (_, ctx) => {
        const quotes = await prisma.quotation.findMany({ where: { tenantId: ctx.tenantId } });
        const approved = quotes.filter((q) => q.status === 'APPROVED');
        const pending = quotes.filter((q) => q.status === 'PENDING');
        const rate = quotes.length > 0 ? Math.round((approved.length / quotes.length) * 100) : 0;

        const summary = `📋 **Quotation Performance**:\n` +
          `• Total Quotations Issued: **${quotes.length}**\n` +
          `• Approved & Converted: **${approved.length}** (${rate}% conversion rate)\n` +
          `• Awaiting Customer Approval: **${pending.length}**`;

        return { toolName: 'get_quotation_summary', success: true, data: { total: quotes.length, approved: approved.length, pending: pending.length, rate }, summaryText: summary };
      }
    );
  }
}

export const aiToolRegistry = new AIToolRegistry();

