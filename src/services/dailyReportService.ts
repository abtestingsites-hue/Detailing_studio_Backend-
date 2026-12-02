import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { InventoryAnalyticsService } from './inventoryAnalyticsService';

export class DailyReportService {
  /**
   * Compute and persist the daily business report for a given tenant and date
   */
  static async generateDailyReport(tenantId: string, targetDate: Date = new Date()) {
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const dateFilter = { gte: startOfDay, lte: endOfDay };

    // 1. Fetch Invoices for target date
    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        createdAt: dateFilter,
        status: { not: 'CANCELLED' },
      },
    });

    let serviceRevenue = new Prisma.Decimal(0);
    let productRetailRevenue = new Prisma.Decimal(0);
    let productWholesaleRevenue = new Prisma.Decimal(0);
    let pendingReceivables = new Prisma.Decimal(0);
    let taxCollected = new Prisma.Decimal(0);
    let serviceJobsCount = 0;
    let productInvoicesCount = 0;

    for (const inv of invoices) {
      const invTotal = inv.totalAmount;
      const invTax = inv.cgst.add(inv.sgst).add(inv.igst);
      taxCollected = taxCollected.add(invTax);
      pendingReceivables = pendingReceivables.add(inv.balanceDue);

      if (inv.classification === 'PRODUCT_RETAIL') {
        productRetailRevenue = productRetailRevenue.add(invTotal);
        productInvoicesCount++;
      } else if (inv.classification === 'PRODUCT_WHOLESALE') {
        productWholesaleRevenue = productWholesaleRevenue.add(invTotal);
        productInvoicesCount++;
      } else {
        serviceRevenue = serviceRevenue.add(invTotal);
        serviceJobsCount++;
      }
    }

    // 2. Payments collected on target date
    const payments = await prisma.payment.findMany({
      where: {
        tenantId,
        paymentDate: dateFilter,
        status: 'SUCCESS',
      },
    });

    let totalCollections = new Prisma.Decimal(0);
    for (const p of payments) {
      totalCollections = totalCollections.add(p.amount);
    }

    // 3. Vendor Payables and Purchases
    const [purchaseOrders, purchaseBills, vendorPayments] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where: { tenantId, orderDate: dateFilter },
      }),
      prisma.purchaseBill.findMany({
        where: { tenantId, billDate: dateFilter },
      }),
      prisma.vendorPayment.findMany({
        where: { tenantId, paymentDate: dateFilter },
      }),
    ]);

    let purchasesTotal = new Prisma.Decimal(0);
    for (const po of purchaseOrders) {
      purchasesTotal = purchasesTotal.add(po.totalAmount);
    }

    let vendorPayables = new Prisma.Decimal(0);
    // Unpaid balance on all active purchase bills
    const allPendingBills = await prisma.purchaseBill.findMany({
      where: { tenantId, status: { in: ['PENDING', 'PARTIALLY_PAID'] } },
    });
    for (const pb of allPendingBills) {
      vendorPayables = vendorPayables.add(pb.balanceDue);
    }

    // 4. Quotations
    const quotations = await prisma.quotation.findMany({
      where: { tenantId, createdAt: dateFilter },
    });
    const quotationsCount = quotations.length;
    const quotationsAcceptedCount = quotations.filter((q) =>
      ['ACCEPTED', 'CONVERTED'].includes(q.status)
    ).length;

    // 5. Inventory & Dead stock
    const [products, deadStockData] = await Promise.all([
      prisma.product.findMany({ where: { tenantId } }),
      InventoryAnalyticsService.getDeadStockIntelligence(tenantId).catch(() => ({
        summary: { totalTiedUpCapital: 0 },
        items: [],
      })),
    ]);

    const lowStockItemsCount = products.filter(
      (p) => Number(p.stockQuantity) <= Number(p.minStockLevel)
    ).length;
    const deadStockValuation = new Prisma.Decimal(deadStockData.summary?.totalTiedUpCapital || 0);

    // 6. Data-grounded AI Operational Insights & Executive Summary
    const totalDailyRevenue = serviceRevenue.add(productRetailRevenue).add(productWholesaleRevenue);
    const servicePercent = totalDailyRevenue.isPositive()
      ? Math.round(Number(serviceRevenue.mul(100).div(totalDailyRevenue)))
      : 0;
    const productPercent = totalDailyRevenue.isPositive()
      ? 100 - servicePercent
      : 0;

    const insights: Array<{ title: string; category: string; description: string; priority: 'HIGH' | 'MEDIUM' | 'INFO' }> = [];

    if (totalDailyRevenue.isPositive()) {
      insights.push({
        title: 'Revenue Channel Split',
        category: 'FINANCIAL',
        description: `Service detailing generated ₹${Number(serviceRevenue).toLocaleString('en-IN')} (${servicePercent}%), while product sales contributed ₹${Number(productRetailRevenue.add(productWholesaleRevenue)).toLocaleString('en-IN')} (${productPercent}%).`,
        priority: 'INFO',
      });
    }

    if (pendingReceivables.isPositive()) {
      insights.push({
        title: 'Outstanding Receivables Alert',
        category: 'CREDIT_RISK',
        description: `₹${Number(pendingReceivables).toLocaleString('en-IN')} pending across ${invoices.filter((i) => Number(i.balanceDue) > 0).length} customer invoices. Automated WhatsApp reminder dispatch recommended.`,
        priority: Number(pendingReceivables) > 50000 ? 'HIGH' : 'MEDIUM',
      });
    }

    if (lowStockItemsCount > 0) {
      insights.push({
        title: 'Inventory Alert Thresholds Triggered',
        category: 'SUPPLY_CHAIN',
        description: `${lowStockItemsCount} detailing products are below safe reorder thresholds. Review vendor reorder recommendations.`,
        priority: 'HIGH',
      });
    }

    if (Number(deadStockValuation) > 0) {
      insights.push({
        title: 'Dead Stock Working Capital',
        category: 'WORKING_CAPITAL',
        description: `₹${Number(deadStockValuation).toLocaleString('en-IN')} capital tied up in slow-moving/inactive inventory. Recommend promotional bundle packages.`,
        priority: 'MEDIUM',
      });
    }

    const executiveSummary = `Studio operations report for ${startOfDay.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}: Total invoiced billing reached ₹${Number(totalDailyRevenue).toLocaleString('en-IN')} (Collections: ₹${Number(totalCollections).toLocaleString('en-IN')}) across ${serviceJobsCount} service work orders and ${productInvoicesCount} product POS bills. GST tax liability collected stands at ₹${Number(taxCollected).toLocaleString('en-IN')}.`;

    // 7. Upsert into database
    const report = await prisma.dailyBusinessReport.upsert({
      where: {
        tenantId_reportDate: {
          tenantId,
          reportDate: startOfDay,
        },
      },
      create: {
        tenantId,
        reportDate: startOfDay,
        serviceRevenue,
        productRetailRevenue,
        productWholesaleRevenue,
        totalCollections,
        pendingReceivables,
        vendorPayables,
        purchasesTotal,
        taxCollected,
        serviceJobsCount,
        productInvoicesCount,
        quotationsCount,
        quotationsAcceptedCount,
        lowStockItemsCount,
        deadStockValuation,
        executiveSummary,
        aiInsightsJson: JSON.stringify(insights),
      },
      update: {
        serviceRevenue,
        productRetailRevenue,
        productWholesaleRevenue,
        totalCollections,
        pendingReceivables,
        vendorPayables,
        purchasesTotal,
        taxCollected,
        serviceJobsCount,
        productInvoicesCount,
        quotationsCount,
        quotationsAcceptedCount,
        lowStockItemsCount,
        deadStockValuation,
        executiveSummary,
        aiInsightsJson: JSON.stringify(insights),
      },
    });

    return {
      ...report,
      aiInsights: insights,
    };
  }

  /**
   * Fetch daily report for given date, generating if not existing
   */
  static async getDailyDigest(tenantId: string, date?: string | Date) {
    const target = date ? new Date(date) : new Date();
    const startOfDay = new Date(target);
    startOfDay.setHours(0, 0, 0, 0);

    let report = await prisma.dailyBusinessReport.findUnique({
      where: {
        tenantId_reportDate: {
          tenantId,
          reportDate: startOfDay,
        },
      },
    });

    if (!report) {
      return DailyReportService.generateDailyReport(tenantId, target);
    }

    let parsedInsights = [];
    try {
      if (report.aiInsightsJson) {
        parsedInsights = JSON.parse(report.aiInsightsJson);
      }
    } catch {
      parsedInsights = [];
    }

    return {
      ...report,
      aiInsights: parsedInsights,
    };
  }
}
