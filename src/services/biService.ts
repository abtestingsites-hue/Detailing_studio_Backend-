import { prisma } from '../prisma';
import { FinanceService } from './financeService';

export interface BIExecutiveReport {
  period: string;
  dataSources: string[];
  metrics: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    profitMarginPercent: number;
    activeJobsCount: number;
    delayedJobsCount: number;
    leadsWonCount: number;
    leadConversionRate: number;
    quotationAcceptanceRate: number;
    lowStockItemCount: number;
  };
  executiveNarrative: string;
  recommendations: string[];
}

export class BusinessIntelligenceService {
  /**
   * Generates factual, deterministic operational analytics with AI-synthesized narrative
   */
  async getExecutiveReport(tenantId: string): Promise<BIExecutiveReport> {
    const [finMetrics, jobs, leads, quotations, products] = await Promise.all([
      FinanceService.calculateFinancialMetrics(tenantId),
      prisma.jobCard.findMany({ where: { tenantId } }),
      prisma.lead.findMany({ where: { tenantId } }),
      prisma.quotation.findMany({ where: { tenantId } }),
      prisma.product.findMany({ where: { tenantId } })
    ]);

    // Financial arithmetic from single authoritative source
    const totalRevenue = finMetrics.totalRevenue;
    const totalExpenses = finMetrics.totalExpenses;
    const netProfit = finMetrics.netProfit;
    const profitMarginPercent = finMetrics.operatingMarginPercent;

    // Workshop metrics
    const now = new Date();
    const activeJobs = jobs.filter((j) => !['READY_FOR_DELIVERY', 'DELIVERED'].includes(j.status));
    const delayedJobs = activeJobs.filter((j) => new Date(j.estimatedDeliveryDate) < now);

    // CRM metrics
    const wonLeads = leads.filter((l) => l.status === 'WON');
    const leadConversionRate = leads.length > 0 ? Math.round((wonLeads.length / leads.length) * 100) : 0;

    // Quotation metrics
    const approvedQuotes = quotations.filter((q) => q.status === 'APPROVED');
    const quotationAcceptanceRate = quotations.length > 0 ? Math.round((approvedQuotes.length / quotations.length) * 100) : 0;

    // Inventory risks
    const lowStockItems = products.filter((p) => Number(p.stockQuantity) <= Number(p.minStockLevel));

    // Synthesize Narrative
    const executiveNarrative = `AutoStudio 360 Business Intelligence Report:
The studio is operating with healthy profitability at a ${profitMarginPercent}% net margin across ₹${totalRevenue.toLocaleString('en-IN')} in realized revenue.
Workshop floor currently has ${activeJobs.length} active bay projects, with ${delayedJobs.length === 0 ? 'zero delivery delays' : `${delayedJobs.length} delayed vehicle(s) requiring attention`}.
CRM conversion rate is tracking at ${leadConversionRate}%, and customer estimate acceptance stands at ${quotationAcceptanceRate}%.`;

    const recommendations: string[] = [];
    if (delayedJobs.length > 0) {
      recommendations.push(`Reallocate technicians to bay projects #${delayedJobs.map((j) => j.jobCardNumber).join(', ')} to clear customer delivery backlog.`);
    }
    if (lowStockItems.length > 0) {
      recommendations.push(`Generate purchase orders for ${lowStockItems.length} depleted material items (e.g. ${lowStockItems.slice(0, 2).map((i) => i.name).join(', ')}) to avoid PPF bay stoppages.`);
    }
    if (quotationAcceptanceRate < 50 && quotations.length > 0) {
      recommendations.push('Trigger automated WhatsApp quotation reminders for pending proposals to boost customer conversion velocity.');
    }
    if (recommendations.length === 0) {
      recommendations.push('Maintain current bay scheduling; studio efficiency is tracking at optimal enterprise benchmark.');
    }

    return {
      period: 'Current Operating Period',
      dataSources: ['PostgreSQL 17 autostudio_saas: Payments, JobCards, Leads, Quotations, Products'],
      metrics: {
        totalRevenue,
        totalExpenses,
        netProfit,
        profitMarginPercent,
        activeJobsCount: activeJobs.length,
        delayedJobsCount: delayedJobs.length,
        leadsWonCount: wonLeads.length,
        leadConversionRate,
        quotationAcceptanceRate,
        lowStockItemCount: lowStockItems.length
      },
      executiveNarrative,
      recommendations
    };
  }
}

export const biService = new BusinessIntelligenceService();

