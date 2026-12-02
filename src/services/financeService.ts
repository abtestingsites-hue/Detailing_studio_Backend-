import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { InventoryService } from './inventoryService';
import { realtimeHub } from './realtimeService';

export interface GenerateInvoiceInput {
  jobCardId: string;
  isInterstate?: boolean;
  discount?: number | string;
  branchId?: string;
}

export interface RecordPaymentInput {
  amount: number | string;
  paymentMethod?: string;
  transactionRef?: string;
  notes?: string;
  branchId?: string;
}

export interface CreateAdjustmentInput {
  amount: number | string;
  adjustmentType: 'CREDIT' | 'DEBIT' | 'OPENING_BALANCE' | 'REVENUE_CORRECTION' | 'WRITE_OFF';
  reason: string;
  supportingReference?: string;
  authorizedUser: string;
  branchId?: string;
  approvalStatus?: 'APPROVED' | 'PENDING' | 'REJECTED';
  effectiveDate?: Date;
}

export interface FinancialFilterOptions {
  branchId?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface GenerateProductInvoiceInput {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  stateCode?: string;
  branchId?: string;
  classification: 'PRODUCT_RETAIL' | 'PRODUCT_WHOLESALE';
  isInterstate?: boolean;
  isGstInclusive?: boolean;
  quotationId?: string;
  items: Array<{
    productId: string;
    quantity: number | string;
    rate?: number | string;
    discount?: number | string;
    gstRate?: number | string;
    hsnSac?: string;
  }>;
  discount?: number | string;
  notes?: string;
  payment?: {
    paymentMethod: string;
    amountPaid: number | string;
    transactionRef?: string;
    notes?: string;
  };
}

export interface FinancialMetricsResult {
  totalInvoiceValue: number;       // Gross Invoiced amount on active (non-cancelled) invoices
  totalPaymentsCollected: number;  // Gross successful payments received
  refundedAmount: number;          // Total refunds & reversals
  netCollections: number;          // totalPaymentsCollected - refundedAmount
  manualAdjustments: number;       // Net approved accounting adjustments
  totalRevenue: number;            // Net Collections + Net Approved Adjustments
  outstandingReceivables: number;  // Unpaid balance on active invoices
  pendingPayments: number;         // Identical to outstandingReceivables
  cancelledInvoiceValue: number;   // Gross total of cancelled invoices
  totalExpenses: number;           // Operational expenses within scope
  netProfit: number;               // totalRevenue - totalExpenses
  operatingMarginPercent: number;  // (netProfit / totalRevenue) * 100
  invoiceCount: number;
  paymentCount: number;
  activeInvoiceCount: number;
}

export class FinanceService {
  /**
   * Calculate GST breakdown using Decimal arithmetic
   */
  static calculateGST(
    subtotalVal: Prisma.Decimal | number | string,
    discountVal: Prisma.Decimal | number | string = 0,
    isInterstate: boolean = false
  ) {
    const subtotal = new Prisma.Decimal(subtotalVal);
    const discount = new Prisma.Decimal(discountVal);
    const taxableAmount = Prisma.Decimal.max(0, subtotal.sub(discount));

    let cgst = new Prisma.Decimal(0);
    let sgst = new Prisma.Decimal(0);
    let igst = new Prisma.Decimal(0);

    if (isInterstate) {
      igst = taxableAmount.mul(0.18).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    } else {
      cgst = taxableAmount.mul(0.09).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      sgst = taxableAmount.mul(0.09).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    }

    const totalAmount = taxableAmount.add(cgst).add(sgst).add(igst);

    return {
      subtotal,
      discount,
      taxableAmount,
      cgst,
      sgst,
      igst,
      totalAmount,
    };
  }

  /**
   * Authoritative Single Source of Truth for Financial Revenue & Collections
   * Applies strict accounting rules:
   * - Only SUCCESS payments count toward collections.
   * - Deducts refunded amounts and reversals.
   * - Excludes cancelled invoices from receivables and revenue.
   * - Filters by branch and date boundaries.
   * - Detects and prevents duplicate payment double-counting.
   */
  static async calculateFinancialMetrics(
    tenantId: string,
    options?: FinancialFilterOptions
  ): Promise<FinancialMetricsResult> {
    const invoiceWhere: Prisma.InvoiceWhereInput = { tenantId };
    const paymentWhere: Prisma.PaymentWhereInput = { tenantId };
    const expenseWhere: Prisma.ExpenseWhereInput = { tenantId };
    const adjWhere: Prisma.AccountingAdjustmentWhereInput = { tenantId, approvalStatus: 'APPROVED' };

    if (options?.branchId) {
      invoiceWhere.branchId = options.branchId;
      paymentWhere.branchId = options.branchId;
      expenseWhere.branchId = options.branchId;
      adjWhere.branchId = options.branchId;
    }

    if (options?.startDate || options?.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (options.startDate) dateFilter.gte = options.startDate;
      if (options.endDate) dateFilter.lte = options.endDate;

      invoiceWhere.createdAt = dateFilter;
      paymentWhere.paymentDate = dateFilter;
      expenseWhere.date = dateFilter;
      adjWhere.effectiveDate = dateFilter;
    }

    const [invoices, payments, expenses, adjustments] = await Promise.all([
      prisma.invoice.findMany({ where: invoiceWhere }),
      prisma.payment.findMany({ where: paymentWhere }),
      prisma.expense.findMany({ where: expenseWhere }),
      prisma.accountingAdjustment.findMany({ where: adjWhere }),
    ]);

    let totalInvoiceValue = new Prisma.Decimal(0);
    let outstandingReceivables = new Prisma.Decimal(0);
    let cancelledInvoiceValue = new Prisma.Decimal(0);
    let activeInvoiceCount = 0;

    for (const inv of invoices) {
      if (inv.status === 'CANCELLED') {
        cancelledInvoiceValue = cancelledInvoiceValue.add(inv.totalAmount);
      } else {
        activeInvoiceCount++;
        totalInvoiceValue = totalInvoiceValue.add(inv.totalAmount);
        outstandingReceivables = outstandingReceivables.add(inv.balanceDue);
      }
    }

    let totalPaymentsCollected = new Prisma.Decimal(0);
    let refundedAmount = new Prisma.Decimal(0);
    let successfulPaymentCount = 0;

    // Track transaction references to prevent duplicate counting
    const processedReferences = new Set<string>();

    for (const p of payments) {
      // Exclude failed or pending payments
      if (p.status === 'FAILED' || p.status === 'PENDING' || p.status === 'CANCELLED') {
        continue;
      }

      // Check for duplicate payment references (only if non-trivial reference string)
      if (p.transactionRef && p.transactionRef !== 'ADVANCE-ADJUSTMENT') {
        const uniqueKey = `${p.invoiceId}:${p.transactionRef}:${p.amount}`;
        if (processedReferences.has(uniqueKey)) {
          // Skip exact duplicate reference
          continue;
        }
        processedReferences.add(uniqueKey);
      }

      if (p.status === 'REFUNDED') {
        refundedAmount = refundedAmount.add(p.amount);
      } else {
        // SUCCESS or PARTIALLY_REFUNDED
        successfulPaymentCount++;
        totalPaymentsCollected = totalPaymentsCollected.add(p.amount);
        if (p.refundedAmount && new Prisma.Decimal(p.refundedAmount).isPositive()) {
          refundedAmount = refundedAmount.add(p.refundedAmount);
        }
      }
    }

    const netCollections = Prisma.Decimal.max(0, totalPaymentsCollected.sub(refundedAmount));

    // Calculate manual adjustments
    let manualAdjustments = new Prisma.Decimal(0);
    for (const adj of adjustments) {
      if (adj.adjustmentType === 'CREDIT' || adj.adjustmentType === 'OPENING_BALANCE') {
        manualAdjustments = manualAdjustments.add(adj.amount);
      } else if (
        adj.adjustmentType === 'DEBIT' ||
        adj.adjustmentType === 'WRITE_OFF' ||
        adj.adjustmentType === 'REVENUE_CORRECTION'
      ) {
        manualAdjustments = manualAdjustments.sub(adj.amount);
      }
    }

    // Total Studio Revenue is realized net collections + approved net adjustments
    const totalRevenue = Prisma.Decimal.max(0, netCollections.add(manualAdjustments));

    let totalExpenses = new Prisma.Decimal(0);
    for (const exp of expenses) {
      totalExpenses = totalExpenses.add(exp.amount);
    }

    const netProfit = totalRevenue.sub(totalExpenses);
    const operatingMarginPercent = totalRevenue.isPositive()
      ? Math.round(Number(netProfit.mul(100).div(totalRevenue).toFixed(1)))
      : 0;

    return {
      totalInvoiceValue: Number(totalInvoiceValue),
      totalPaymentsCollected: Number(totalPaymentsCollected),
      refundedAmount: Number(refundedAmount),
      netCollections: Number(netCollections),
      manualAdjustments: Number(manualAdjustments),
      totalRevenue: Number(totalRevenue),
      outstandingReceivables: Number(outstandingReceivables),
      pendingPayments: Number(outstandingReceivables),
      cancelledInvoiceValue: Number(cancelledInvoiceValue),
      totalExpenses: Number(totalExpenses),
      netProfit: Number(netProfit),
      operatingMarginPercent,
      invoiceCount: invoices.length,
      paymentCount: successfulPaymentCount,
      activeInvoiceCount,
    };
  }

  /**
   * Deterministic Monthly Trend for charts (Calculated directly from actual payments & expenses)
   * Zero hardcoding or mock baselines.
   */
  static async getMonthlyFinancialTrend(
    tenantId: string,
    options?: { branchId?: string; monthsCount?: number }
  ) {
    const monthsCount = options?.monthsCount || 6;
    const now = new Date();
    const months: { key: string; label: string; start: Date; end: Date }[] = [];

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      const label = d.toLocaleString('en-US', { month: 'short' });
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label, start, end });
    }

    const trend = [];
    for (const m of months) {
      const metrics = await this.calculateFinancialMetrics(tenantId, {
        branchId: options?.branchId,
        startDate: m.start,
        endDate: m.end,
      });

      trend.push({
        month: m.label,
        revenue: metrics.totalRevenue,
        expenses: metrics.totalExpenses,
        netProfit: metrics.netProfit,
      });
    }

    return trend;
  }

  /**
   * List all invoices for tenant with optional filters
   */
  static async listInvoices(
    tenantId: string,
    options: { status?: string; customerId?: string; branchId?: string } = {}
  ) {
    const where: Prisma.InvoiceWhereInput = { tenantId };
    if (options.status) where.status = options.status;
    if (options.customerId) where.customerId = options.customerId;
    if (options.branchId) where.branchId = options.branchId;

    const invoices = await prisma.invoice.findMany({
      where,
      include: {
        customer: true,
        jobCard: {
          include: { vehicle: true },
        },
        items: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const metrics = await this.calculateFinancialMetrics(tenantId, {
      branchId: options.branchId,
    });

    return {
      invoices,
      summary: {
        totalBilled: metrics.totalInvoiceValue,
        totalCollected: metrics.netCollections,
        totalPending: metrics.outstandingReceivables,
        totalRevenue: metrics.totalRevenue,
        refundedAmount: metrics.refundedAmount,
        manualAdjustments: metrics.manualAdjustments,
      },
    };
  }

  /**
   * Generate official GST Invoice from Job Card
   */
  static async generateInvoice(tenantId: string, input: GenerateInvoiceInput) {
    const jobCard = await prisma.jobCard.findFirst({
      where: { id: input.jobCardId, tenantId },
      include: {
        customer: true,
        vehicle: true,
        invoice: true,
      },
    });

    if (!jobCard) throw new Error('Job Card not found');
    if (jobCard.invoice) {
      throw new Error(`Invoice ${jobCard.invoice.invoiceNumber} already exists for this Job Card`);
    }

    const count = await prisma.invoice.count({ where: { tenantId } });
    const invoiceNumber = `INV-26-${(count + 5001).toString()}`;
    const branchId = input.branchId || jobCard.branchId || null;

    const { subtotal, discount, taxableAmount, cgst, sgst, igst, totalAmount } = this.calculateGST(
      jobCard.estimatedCost,
      input.discount || 0,
      input.isInterstate || false
    );

    const advanceAdjusted = Prisma.Decimal.min(jobCard.advancePaid, totalAmount);
    const balanceDue = Prisma.Decimal.max(0, totalAmount.sub(advanceAdjusted));
    const status = balanceDue.isZero()
      ? 'PAID'
      : advanceAdjusted.isPositive()
        ? 'PARTIALLY_PAID'
        : 'ISSUED';

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    return prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          branchId,
          invoiceNumber,
          jobCardId: jobCard.id,
          customerId: jobCard.customerId,
          subtotal,
          discount,
          taxableAmount,
          cgst,
          sgst,
          igst,
          totalAmount,
          advanceAdjusted,
          balanceDue,
          status,
          dueDate,
          items: {
            create: [
              {
                description: `Automotive Detailing & Services: ${jobCard.servicesList}`,
                hsnSac: '998729',
                quantity: 1,
                rate: subtotal,
                amount: subtotal,
              },
            ],
          },
        },
        include: {
          customer: true,
          jobCard: { include: { vehicle: true } },
          items: true,
          payments: true,
        },
      });

      // If advance adjusted, record initial payment receipt with branchId and status
      if (advanceAdjusted.isPositive()) {
        const pCount = await tx.payment.count({ where: { tenantId } });
        await tx.payment.create({
          data: {
            tenantId,
            branchId,
            paymentNumber: `RCP-ADV-${(pCount + 1001).toString()}`,
            invoiceId: invoice.id,
            customerId: jobCard.customerId,
            amount: advanceAdjusted,
            status: 'SUCCESS',
            paymentMethod: 'UPI',
            transactionRef: 'ADVANCE-ADJUSTMENT',
            notes: 'Initial job booking advance adjusted',
          },
        });
      }

      // Record automated WhatsApp notification
      await tx.communicationLog.create({
        data: {
          tenantId,
          recipient: jobCard.customer.phone,
          channel: 'WHATSAPP',
          template: 'invoice_generated',
          content: `Hi ${jobCard.customer.name}, tax invoice ${invoiceNumber} for ₹${totalAmount.toString()} has been generated for your ${jobCard.vehicle.model}. Balance due: ₹${balanceDue.toString()}. Tracking link: http://localhost:5173/track/${jobCard.trackingToken}`,
          status: 'SIMULATED',
          relatedId: invoice.id,
        },
      });

      return invoice;
    });
  }

  /**
   * Record payment against an invoice inside an atomic transaction
   */
  static async recordPayment(tenantId: string, invoiceId: string, input: RecordPaymentInput) {
    const payAmount = new Prisma.Decimal(input.amount);
    if (!payAmount.isPositive()) {
      throw new Error('Valid positive payment amount required');
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { customer: true },
    });
    if (!invoice) throw new Error('Invoice not found');

    if (invoice.status === 'CANCELLED') {
      throw new Error('Cannot record payments against a CANCELLED invoice');
    }

    if (payAmount.gt(invoice.balanceDue)) {
      throw new Error(`Payment of ₹${payAmount} exceeds outstanding balance due of ₹${invoice.balanceDue}`);
    }

    const pCount = await prisma.payment.count({ where: { tenantId } });
    const paymentNumber = `RCP-26-${(pCount + 3001).toString()}`;
    const branchId = input.branchId || invoice.branchId || null;

    const newBalance = invoice.balanceDue.sub(payAmount);
    const newStatus = newBalance.isZero() ? 'PAID' : 'PARTIALLY_PAID';

    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          tenantId,
          branchId,
          paymentNumber,
          invoiceId,
          customerId: invoice.customerId,
          amount: payAmount,
          status: 'SUCCESS',
          paymentMethod: input.paymentMethod || 'UPI',
          transactionRef: input.transactionRef || `UPI-${Math.floor(100000000000 + Math.random() * 900000000000)}`,
          notes: input.notes || 'Invoice payment settled',
        },
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          balanceDue: newBalance,
          status: newStatus,
        },
        include: {
          customer: true,
          payments: true,
        },
      });

      // Confirmation notification
      await tx.communicationLog.create({
        data: {
          tenantId,
          recipient: invoice.customer.phone,
          channel: 'WHATSAPP',
          template: 'payment_received',
          content: `Payment received: ₹${payAmount.toString()} for Invoice ${invoice.invoiceNumber}. Remaining balance: ₹${newBalance.toString()}. Thank you!`,
          status: 'SIMULATED',
          relatedId: payment.id,
        },
      });

      return { payment, invoice: updatedInvoice };
    });
  }

  /**
   * Cancel an invoice and release its balance due
   */
  static async cancelInvoice(tenantId: string, invoiceId: string, reason: string, authorizedUser: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { payments: true },
    });

    if (!invoice) throw new Error('Invoice not found');
    if (invoice.status === 'CANCELLED') throw new Error('Invoice is already cancelled');

    const totalPaid = invoice.payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((acc, p) => acc.add(p.amount), new Prisma.Decimal(0));

    if (totalPaid.gt(0)) {
      throw new Error(`Cannot cancel invoice with settled payments of ₹${totalPaid}. Process refund or reversal first.`);
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: 'CANCELLED',
          balanceDue: new Prisma.Decimal(0),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: authorizedUser,
          action: 'INVOICE_CANCELLED',
          entityType: 'Invoice',
          entityId: invoiceId,
          details: JSON.stringify({ previousStatus: invoice.status, reason, authorizedUser }),
        },
      });

      return updated;
    });
  }

  /**
   * Process refund or reversal on a payment
   */
  static async refundPayment(
    tenantId: string,
    paymentId: string,
    refundAmountVal: number | string,
    reason: string,
    authorizedUser: string
  ) {
    const refundDecimal = new Prisma.Decimal(refundAmountVal);
    if (!refundDecimal.isPositive()) throw new Error('Valid positive refund amount required');

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, tenantId },
      include: { invoice: true },
    });

    if (!payment) throw new Error('Payment not found');
    if (payment.status !== 'SUCCESS') throw new Error(`Cannot refund payment with status ${payment.status}`);

    const existingRefunded = new Prisma.Decimal(payment.refundedAmount || 0);
    const maxRefundable = payment.amount.sub(existingRefunded);

    if (refundDecimal.gt(maxRefundable)) {
      throw new Error(`Refund amount ₹${refundDecimal} exceeds maximum refundable amount ₹${maxRefundable}`);
    }

    const totalRefunded = existingRefunded.add(refundDecimal);
    const isFullRefund = totalRefunded.gte(payment.amount);
    const newPaymentStatus = isFullRefund ? 'REFUNDED' : 'SUCCESS';

    return prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          refundedAmount: totalRefunded,
          status: newPaymentStatus,
          notes: `${payment.notes || ''} [Refunded ₹${refundDecimal} on ${new Date().toISOString()}: ${reason}]`.trim(),
        },
      });

      // Reinstate balance due on the invoice
      const updatedInvoice = await tx.invoice.update({
        where: { id: payment.invoiceId },
        data: {
          balanceDue: payment.invoice.balanceDue.add(refundDecimal),
          status: payment.invoice.balanceDue.add(refundDecimal).eq(payment.invoice.totalAmount)
            ? 'ISSUED'
            : 'PARTIALLY_PAID',
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: authorizedUser,
          action: 'PAYMENT_REFUNDED',
          entityType: 'Payment',
          entityId: paymentId,
          details: JSON.stringify({
            refundAmount: refundDecimal.toString(),
            reason,
            authorizedUser,
            invoiceId: payment.invoiceId,
          }),
        },
      });

      return { payment: updatedPayment, invoice: updatedInvoice };
    });
  }

  /**
   * Create an Auditable Manual Accounting Adjustment
   * (Never modifies historical invoices merely to alter dashboard revenue)
   */
  static async createAdjustment(tenantId: string, input: CreateAdjustmentInput) {
    const amountDecimal = new Prisma.Decimal(input.amount);
    if (!amountDecimal.isPositive()) throw new Error('Valid positive adjustment amount required');

    const count = await prisma.accountingAdjustment.count({ where: { tenantId } });
    const adjustmentNumber = `ADJ-26-${(count + 1001).toString()}`;

    const adjustment = await prisma.accountingAdjustment.create({
      data: {
        tenantId,
        branchId: input.branchId || null,
        adjustmentNumber,
        amount: amountDecimal,
        adjustmentType: input.adjustmentType,
        reason: input.reason,
        supportingReference: input.supportingReference || null,
        authorizedUser: input.authorizedUser,
        approvalStatus: input.approvalStatus || 'APPROVED',
        effectiveDate: input.effectiveDate || new Date(),
      },
      include: { branch: true },
    });

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: input.authorizedUser,
        action: 'ACCOUNTING_ADJUSTMENT_CREATED',
        entityType: 'AccountingAdjustment',
        entityId: adjustment.id,
        details: JSON.stringify(input),
      },
    });

    return adjustment;
  }

  /**
   * List accounting adjustments
   */
  static async listAdjustments(
    tenantId: string,
    options?: { branchId?: string; approvalStatus?: string }
  ) {
    const where: Prisma.AccountingAdjustmentWhereInput = { tenantId };
    if (options?.branchId) where.branchId = options.branchId;
    if (options?.approvalStatus) where.approvalStatus = options.approvalStatus;

    return prisma.accountingAdjustment.findMany({
      where,
      include: { branch: true },
      orderBy: { effectiveDate: 'desc' },
    });
  }

  /**
   * Fast POS / Product Invoicing Engine
   * Atomically generates Retail or Wholesale Tax Invoice, deducts warehouse inventory,
   * creates immutable movement ledgers, records payment, and recalculates stock alerts.
   */
  static async generateProductInvoice(tenantId: string, input: GenerateProductInvoiceInput) {
    if (!input.items || input.items.length === 0) {
      throw new Error('At least one product item is required for product billing');
    }

    // 1. Resolve or create customer (support walk-in)
    let customerId = input.customerId;
    if (!customerId) {
      const walkInName = input.customerName?.trim() || 'Walk-in Retail Customer';
      const walkInPhone = input.customerPhone?.trim() || '9999999999';

      let customer = await prisma.customer.findFirst({
        where: { tenantId, phone: walkInPhone },
      });

      if (!customer) {
        customer = await prisma.customer.create({
          data: {
            tenantId,
            name: walkInName,
            phone: walkInPhone,
            email: input.customerEmail || null,
            notes: input.customerGstin ? `GSTIN: ${input.customerGstin}` : null,
            customerType: 'WALK_IN',
          },
        });
      }
      customerId = customer.id;
    }

    // 2. Load all products & validate inventory stock
    const productIds = input.items.map((i) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, tenantId },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of input.items) {
      const prod = productMap.get(item.productId);
      if (!prod) throw new Error(`Product ${item.productId} not found in this studio`);
      const qtyReq = new Prisma.Decimal(item.quantity);
      if (qtyReq.lte(0)) throw new Error(`Invalid quantity ${item.quantity} for product ${prod.name}`);
      if (prod.stockQuantity.lt(qtyReq)) {
        throw new Error(
          `Insufficient stock for "${prod.name}" (${prod.sku})! Requested: ${qtyReq} ${prod.unit}, Available: ${prod.stockQuantity} ${prod.unit}`
        );
      }
    }

    // 3. Calculate GST and Line items
    const prefix = input.classification === 'PRODUCT_WHOLESALE' ? 'INV-WS' : 'INV-RET';
    const invCount = await prisma.invoice.count({ where: { tenantId } });
    const invoiceNumber = `${prefix}-26-${(invCount + 6001).toString()}`;

    let subtotal = new Prisma.Decimal(0);
    let totalDiscount = new Prisma.Decimal(input.discount || 0);
    let taxableAmount = new Prisma.Decimal(0);
    let cgst = new Prisma.Decimal(0);
    let sgst = new Prisma.Decimal(0);
    let igst = new Prisma.Decimal(0);

    const preparedItems: Array<{
      productId: string;
      productImage?: string | null;
      description: string;
      hsnSac: string;
      quantity: Prisma.Decimal;
      unit: string;
      rate: Prisma.Decimal;
      discount: Prisma.Decimal;
      gstRate: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      amount: Prisma.Decimal;
    }> = [];

    for (const item of input.items) {
      const prod = productMap.get(item.productId)!;
      const qty = new Prisma.Decimal(item.quantity);

      // Determine unit price
      let unitPrice = new Prisma.Decimal(prod.sellingPrice);
      if (input.classification === 'PRODUCT_WHOLESALE') {
        unitPrice = prod.wholesalePrice ? new Prisma.Decimal(prod.wholesalePrice) : unitPrice;
      }
      if (item.rate !== undefined && item.rate !== null && item.rate !== '') {
        unitPrice = new Prisma.Decimal(item.rate);
      }

      const itemGstRate = new Prisma.Decimal(item.gstRate !== undefined ? item.gstRate : prod.gstRate);
      const itemDiscount = new Prisma.Decimal(item.discount || 0);
      const grossLine = qty.mul(unitPrice).sub(itemDiscount);

      let lineTaxable = grossLine;
      let lineTax = new Prisma.Decimal(0);

      const isInclusive = input.isGstInclusive !== undefined ? input.isGstInclusive : prod.isGstInclusive;
      if (isInclusive) {
        const factor = new Prisma.Decimal(1).add(itemGstRate.div(100));
        lineTaxable = grossLine.div(factor);
        lineTax = grossLine.sub(lineTaxable);
      } else {
        lineTaxable = grossLine;
        lineTax = lineTaxable.mul(itemGstRate.div(100));
      }

      subtotal = subtotal.add(grossLine);
      taxableAmount = taxableAmount.add(lineTaxable);

      if (input.isInterstate) {
        igst = igst.add(lineTax);
      } else {
        const halfTax = lineTax.div(2);
        cgst = cgst.add(halfTax);
        sgst = sgst.add(halfTax);
      }

      preparedItems.push({
        productId: prod.id,
        productImage: prod.imageUrl || null,
        description: prod.name,
        hsnSac: item.hsnSac || prod.hsnCode || '3402',
        quantity: qty,
        unit: prod.unit,
        rate: unitPrice,
        discount: itemDiscount,
        gstRate: itemGstRate,
        taxAmount: lineTax,
        amount: isInclusive ? grossLine : grossLine.add(lineTax),
      });
    }

    const totalTax = input.isInterstate ? igst : cgst.add(sgst);
    const totalAmount = taxableAmount.add(totalTax).sub(totalDiscount);

    const amountPaid = input.payment && input.payment.amountPaid
      ? new Prisma.Decimal(input.payment.amountPaid)
      : new Prisma.Decimal(0);
    const balanceDue = Prisma.Decimal.max(0, totalAmount.sub(amountPaid));
    const status = balanceDue.lte(0)
      ? 'PAID'
      : amountPaid.isPositive()
        ? 'PARTIALLY_PAID'
        : 'ISSUED';

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (input.classification === 'PRODUCT_WHOLESALE' ? 15 : 3));

    return prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          branchId: input.branchId || null,
          invoiceNumber,
          customerId,
          classification: input.classification,
          billingType: input.classification === 'PRODUCT_WHOLESALE' ? 'WHOLESALE' : 'RETAIL',
          isGstInclusive: Boolean(input.isGstInclusive),
          customerGstin: input.customerGstin || null,
          stateCode: input.stateCode || null,
          quotationId: input.quotationId || null,
          subtotal,
          discount: totalDiscount,
          taxableAmount,
          cgst,
          sgst,
          igst,
          totalAmount,
          advanceAdjusted: amountPaid,
          balanceDue,
          status,
          dueDate,
          items: {
            create: preparedItems.map((pi) => ({
              productId: pi.productId,
              productImage: pi.productImage,
              description: pi.description,
              hsnSac: pi.hsnSac,
              quantity: pi.quantity,
              unit: pi.unit,
              rate: pi.rate,
              discount: pi.discount,
              gstRate: pi.gstRate,
              taxAmount: pi.taxAmount,
              amount: pi.amount,
            })),
          },
        },
        include: {
          customer: true,
          items: { include: { product: true } },
          payments: true,
        },
      });

      for (const pi of preparedItems) {
        const prod = productMap.get(pi.productId)!;
        const beforeQty = prod.stockQuantity;
        const afterQty = beforeQty.sub(pi.quantity);

        await tx.product.update({
          where: { id: pi.productId },
          data: { stockQuantity: afterQty },
        });

        await tx.inventoryMovement.create({
          data: {
            tenantId,
            productId: pi.productId,
            type: 'PRODUCT_SALE',
            movementType: 'PRODUCT_SALE',
            quantity: pi.quantity,
            beforeQuantity: beforeQty,
            afterQuantity: afterQty,
            unit: pi.unit,
            costPerUnit: prod.purchasePrice,
            notes: `Sold on ${input.classification.replace('_', ' ')} Invoice ${invoiceNumber}`,
          },
        });
      }

      if (amountPaid.isPositive() && input.payment) {
        const pCount = await tx.payment.count({ where: { tenantId } });
        await tx.payment.create({
          data: {
            tenantId,
            branchId: input.branchId || null,
            paymentNumber: `RCP-POS-${(pCount + 1001).toString()}`,
            invoiceId: invoice.id,
            customerId,
            amount: amountPaid,
            status: 'SUCCESS',
            paymentMethod: input.payment.paymentMethod || 'UPI',
            transactionRef: input.payment.transactionRef || 'POS-DIRECT',
            notes: input.payment.notes || `Direct ${input.classification.replace('_', ' ')} POS billing payment`,
          },
        });
      }

      return invoice;
    }).then(async (inv) => {
      realtimeHub.broadcast({
        type: 'INVOICE_CREATED',
        tenantId,
        data: {
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          classification: inv.classification,
          totalAmount: Number(inv.totalAmount),
          balanceDue: Number(inv.balanceDue),
          status: inv.status,
          customerName: inv.customer?.name || 'Walk-in Customer',
        },
        timestamp: new Date().toISOString(),
      });

      for (const item of input.items) {
        realtimeHub.broadcast({
          type: 'STOCK_UPDATED',
          tenantId,
          data: {
            productId: item.productId,
            changeQuantity: -Number(item.quantity),
            reason: 'PRODUCT_SALE',
            invoiceNumber: inv.invoiceNumber,
          },
          timestamp: new Date().toISOString(),
        });
        await InventoryService.evaluateStockAlerts(tenantId, item.productId).catch(() => null);
      }
      return inv;
    });
  }
}
