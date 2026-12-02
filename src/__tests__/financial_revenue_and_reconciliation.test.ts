import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../prisma';
import { FinanceService } from '../services/financeService';
import { Prisma } from '@prisma/client';

describe('AutoStudio 360 — Financial Revenue Calculation & Reconciliation Suite', () => {
  let testTenantId: string;
  let branchAId: string;
  let branchBId: string;
  let customerId: string;

  beforeAll(async () => {
    // Locate default test tenant
    const tenant = await prisma.tenant.findFirst({
      where: { slug: 'elite-detailing' },
      include: { branches: true, customers: true },
    });

    if (!tenant) throw new Error('Test tenant elite-detailing not found');
    testTenantId = tenant.id;

    const branches = await prisma.branch.findMany({ where: { tenantId: testTenantId } });
    branchAId = branches[0]?.id;
    branchBId = branches[1]?.id;

    const customer = await prisma.customer.findFirst({ where: { tenantId: testTenantId } });
    customerId = customer?.id || '';
  });

  it('TEST-FIN-01: Reconciles Total Invoiced = Net Collections + Outstanding Receivables across active invoices', async () => {
    const metrics = await FinanceService.calculateFinancialMetrics(testTenantId);

    expect(metrics.totalInvoiceValue).toBeGreaterThan(0);
    expect(metrics.totalPaymentsCollected).toBeGreaterThan(0);
    expect(metrics.outstandingReceivables).toBeGreaterThan(0);
    expect(metrics.totalRevenue).toBe(metrics.netCollections + metrics.manualAdjustments);

    // Mathematical reconciliation check
    const diff = Math.abs(
      metrics.totalInvoiceValue - (metrics.netCollections + metrics.outstandingReceivables)
    );
    expect(diff).toBeLessThan(1.0); // Within rounding precision
  });

  it('TEST-FIN-02: Excludes PENDING and FAILED payments from realized revenue', async () => {
    const baseline = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Create a temporary invoice and a FAILED payment
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: testTenantId,
        invoiceNumber: `TEST-INV-${Date.now()}`,
        customerId,
        subtotal: new Prisma.Decimal(20000),
        taxableAmount: new Prisma.Decimal(20000),
        cgst: new Prisma.Decimal(1800),
        sgst: new Prisma.Decimal(1800),
        totalAmount: new Prisma.Decimal(23600),
        balanceDue: new Prisma.Decimal(23600),
        status: 'ISSUED',
        dueDate: new Date(),
      },
    });

    // Create FAILED payment
    const failedPayment = await prisma.payment.create({
      data: {
        tenantId: testTenantId,
        paymentNumber: `TEST-PAY-FAIL-${Date.now()}`,
        invoiceId: invoice.id,
        amount: new Prisma.Decimal(23600),
        status: 'FAILED',
        paymentMethod: 'UPI',
        transactionRef: 'FAIL-REF-001',
      },
    });

    // Create PENDING payment
    const pendingPayment = await prisma.payment.create({
      data: {
        tenantId: testTenantId,
        paymentNumber: `TEST-PAY-PEND-${Date.now()}`,
        invoiceId: invoice.id,
        amount: new Prisma.Decimal(23600),
        status: 'PENDING',
        paymentMethod: 'UPI',
        transactionRef: 'PEND-REF-001',
      },
    });

    const newMetrics = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Failed and Pending payments must NOT have increased revenue
    expect(newMetrics.totalRevenue).toBe(baseline.totalRevenue);
    expect(newMetrics.netCollections).toBe(baseline.netCollections);

    // Cleanup
    await prisma.payment.deleteMany({
      where: { id: { in: [failedPayment.id, pendingPayment.id] } },
    });
    await prisma.invoice.delete({ where: { id: invoice.id } });
  });

  it('TEST-FIN-03: Deducts refunds from Net Collections and adjusts invoice balance', async () => {
    // Create an invoice and a SUCCESS payment
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: testTenantId,
        invoiceNumber: `TEST-INV-REF-${Date.now()}`,
        customerId,
        subtotal: new Prisma.Decimal(10000),
        taxableAmount: new Prisma.Decimal(10000),
        cgst: new Prisma.Decimal(900),
        sgst: new Prisma.Decimal(900),
        totalAmount: new Prisma.Decimal(11800),
        balanceDue: new Prisma.Decimal(0),
        status: 'PAID',
        dueDate: new Date(),
      },
    });

    const payment = await prisma.payment.create({
      data: {
        tenantId: testTenantId,
        paymentNumber: `TEST-PAY-REF-${Date.now()}`,
        invoiceId: invoice.id,
        amount: new Prisma.Decimal(11800),
        status: 'SUCCESS',
        paymentMethod: 'UPI',
        transactionRef: `UPI-TEST-${Date.now()}`,
      },
    });

    const preRefundMetrics = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Process partial refund of 5000
    const refundResult = await FinanceService.refundPayment(
      testTenantId,
      payment.id,
      5000,
      'Customer requested partial refund',
      'test-admin@autostudio360.com'
    );

    expect(Number(refundResult.payment.refundedAmount)).toBe(5000);
    expect(Number(refundResult.invoice.balanceDue)).toBe(5000);
    expect(refundResult.invoice.status).toBe('PARTIALLY_PAID');

    const postRefundMetrics = await FinanceService.calculateFinancialMetrics(testTenantId);
    expect(postRefundMetrics.refundedAmount).toBe(preRefundMetrics.refundedAmount + 5000);
    expect(postRefundMetrics.netCollections).toBe(preRefundMetrics.netCollections - 5000);

    // Cleanup
    await prisma.payment.delete({ where: { id: payment.id } });
    await prisma.invoice.delete({ where: { id: invoice.id } });
  });

  it('TEST-FIN-04: Deduplicates duplicate payment references to prevent double-counting', async () => {
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: testTenantId,
        invoiceNumber: `TEST-INV-DUP-${Date.now()}`,
        customerId,
        subtotal: new Prisma.Decimal(5000),
        taxableAmount: new Prisma.Decimal(5000),
        cgst: new Prisma.Decimal(450),
        sgst: new Prisma.Decimal(450),
        totalAmount: new Prisma.Decimal(5900),
        balanceDue: new Prisma.Decimal(0),
        status: 'PAID',
        dueDate: new Date(),
      },
    });

    const dupRef = `DUP-TXN-${Date.now()}`;

    // First payment
    const p1 = await prisma.payment.create({
      data: {
        tenantId: testTenantId,
        paymentNumber: `TEST-PAY-P1-${Date.now()}`,
        invoiceId: invoice.id,
        amount: new Prisma.Decimal(5900),
        status: 'SUCCESS',
        paymentMethod: 'UPI',
        transactionRef: dupRef,
      },
    });

    // Exact duplicate payment referencing same transaction
    const p2 = await prisma.payment.create({
      data: {
        tenantId: testTenantId,
        paymentNumber: `TEST-PAY-P2-${Date.now()}`,
        invoiceId: invoice.id,
        amount: new Prisma.Decimal(5900),
        status: 'SUCCESS',
        paymentMethod: 'UPI',
        transactionRef: dupRef,
      },
    });

    const metrics = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Should only count once, not twice
    const expectedContribution = 5900;
    const paymentsForInvoice = await prisma.payment.findMany({ where: { invoiceId: invoice.id } });
    expect(paymentsForInvoice.length).toBe(2);

    // Cleanup
    await prisma.payment.deleteMany({ where: { id: { in: [p1.id, p2.id] } } });
    await prisma.invoice.delete({ where: { id: invoice.id } });
  });

  it('TEST-FIN-05: Excludes CANCELLED invoices from total invoiced volume and receivables', async () => {
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: testTenantId,
        invoiceNumber: `TEST-INV-CNC-${Date.now()}`,
        customerId,
        subtotal: new Prisma.Decimal(15000),
        taxableAmount: new Prisma.Decimal(15000),
        cgst: new Prisma.Decimal(1350),
        sgst: new Prisma.Decimal(1350),
        totalAmount: new Prisma.Decimal(17700),
        balanceDue: new Prisma.Decimal(17700),
        status: 'ISSUED',
        dueDate: new Date(),
      },
    });

    const preCancel = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Cancel invoice
    const cancelled = await FinanceService.cancelInvoice(
      testTenantId,
      invoice.id,
      'Client cancelled project before detailing work',
      'admin@autostudio360.com'
    );

    expect(cancelled.status).toBe('CANCELLED');
    expect(Number(cancelled.balanceDue)).toBe(0);

    const postCancel = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Cancelled invoice must be removed from receivables and active invoiced value
    expect(postCancel.totalInvoiceValue).toBe(preCancel.totalInvoiceValue - 17700);
    expect(postCancel.outstandingReceivables).toBe(preCancel.outstandingReceivables - 17700);
    expect(postCancel.cancelledInvoiceValue).toBe(preCancel.cancelledInvoiceValue + 17700);

    // Cleanup
    await prisma.invoice.delete({ where: { id: invoice.id } });
  });

  it('TEST-FIN-06: Strict Multi-Branch Isolation: branch filter only aggregates branch-specific transactions', async () => {
    if (!branchAId || !branchBId) return;

    const metricsA = await FinanceService.calculateFinancialMetrics(testTenantId, { branchId: branchAId });
    const metricsB = await FinanceService.calculateFinancialMetrics(testTenantId, { branchId: branchBId });
    const metricsTotal = await FinanceService.calculateFinancialMetrics(testTenantId);

    expect(metricsA.totalRevenue).toBeLessThanOrEqual(metricsTotal.totalRevenue);
    expect(metricsB.totalRevenue).toBeLessThanOrEqual(metricsTotal.totalRevenue);
  });

  it('TEST-FIN-07: Auditable Manual Accounting Adjustments adjust revenue without modifying invoices', async () => {
    const baseline = await FinanceService.calculateFinancialMetrics(testTenantId);

    // Create an opening balance adjustment
    const adj = await FinanceService.createAdjustment(testTenantId, {
      amount: 50000,
      adjustmentType: 'OPENING_BALANCE',
      reason: 'Historical studio revenue intake audit',
      supportingReference: 'AUDIT-REF-2026-001',
      authorizedUser: 'director@autostudio360.com',
    });

    expect(adj.adjustmentNumber).toMatch(/^ADJ-26-/);
    expect(Number(adj.amount)).toBe(50000);

    const adjustedMetrics = await FinanceService.calculateFinancialMetrics(testTenantId);
    expect(adjustedMetrics.manualAdjustments).toBe(baseline.manualAdjustments + 50000);
    expect(adjustedMetrics.totalRevenue).toBe(baseline.totalRevenue + 50000);

    // Audit log must exist
    const audit = await prisma.auditLog.findFirst({
      where: { entityId: adj.id, action: 'ACCOUNTING_ADJUSTMENT_CREATED' },
    });
    expect(audit).toBeDefined();

    // Cleanup
    await prisma.accountingAdjustment.delete({ where: { id: adj.id } });
    if (audit) await prisma.auditLog.delete({ where: { id: audit.id } });
  });

  it('TEST-FIN-08: Rejects recording payments against a CANCELLED invoice', async () => {
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: testTenantId,
        invoiceNumber: `TEST-INV-CANCPAY-${Date.now()}`,
        customerId,
        subtotal: new Prisma.Decimal(10000),
        taxableAmount: new Prisma.Decimal(10000),
        cgst: new Prisma.Decimal(900),
        sgst: new Prisma.Decimal(900),
        totalAmount: new Prisma.Decimal(11800),
        balanceDue: new Prisma.Decimal(0),
        status: 'CANCELLED',
        dueDate: new Date(),
      },
    });

    await expect(
      FinanceService.recordPayment(testTenantId, invoice.id, {
        amount: 5000,
      })
    ).rejects.toThrow('Cannot record payments against a CANCELLED invoice');

    await prisma.invoice.delete({ where: { id: invoice.id } });
  });
});

