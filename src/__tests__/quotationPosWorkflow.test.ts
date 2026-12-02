import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../prisma';
import { QuotationService, normalizeIndianPhoneBackend } from '../services/quotationService';
import { FinanceService } from '../services/financeService';
import { getDefaultTenantId } from '../middleware/tenant';

describe('POS Quotation-First Billing Workflow', () => {
  let tenantId: string;
  let product: any;
  let service: any;
  let createdQuotationId: string;
  let createdInvoiceId: string;
  let createdCustomerId: string;

  beforeAll(async () => {
    tenantId = await getDefaultTenantId();
    product = await prisma.product.findFirst({
      where: { tenantId, status: { not: 'DISCONTINUED' }, stockQuantity: { gt: 2 } },
    });
    service = await prisma.service.findFirst({ where: { tenantId } });
  });

  afterAll(async () => {
    // Clean up test records so database stays clean
    if (createdInvoiceId) {
      await prisma.payment.deleteMany({ where: { invoiceId: createdInvoiceId } });
      await prisma.invoiceItem.deleteMany({ where: { invoiceId: createdInvoiceId } });
      await prisma.invoice.deleteMany({ where: { id: createdInvoiceId } });
    }
    if (createdQuotationId) {
      await prisma.inventoryMovement.deleteMany({ where: { referenceId: createdQuotationId } });
      await prisma.quotationItem.deleteMany({ where: { quotationId: createdQuotationId } });
      await prisma.quotation.deleteMany({ where: { id: createdQuotationId } });
    }
    if (createdCustomerId) {
      await prisma.customer.deleteMany({ where: { id: createdCustomerId } });
    }
    await prisma.$disconnect();
  });

  it('normalizes 10-digit Indian mobile numbers to +91 E.164', () => {
    expect(normalizeIndianPhoneBackend('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhoneBackend('09876543210')).toBe('+919876543210');
    expect(normalizeIndianPhoneBackend('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeIndianPhoneBackend('+447123456789')).toBe('+447123456789');
  });

  it('executes full Quotation -> Share -> Online Approval -> Idempotent Invoice -> Payment workflow', async () => {
    expect(product).toBeTruthy();

    const items: any[] = [
      {
        itemType: 'PRODUCT',
        productId: product.id,
        quantity: 1,
      },
    ];
    if (service) {
      items.push({
        itemType: 'SERVICE',
        serviceId: service.id,
        quantity: 1,
      });
    }

    // 1. Create Unified Quotation (No Invoice created)
    const quotation = await QuotationService.createUnifiedQuotation(tenantId, {
      customerName: 'POS Test Customer',
      customerPhone: '9876599887',
      classification: service ? 'MIXED' : 'PRODUCT_RETAIL',
      items,
      status: 'GENERATED',
      createdBy: 'Test Runner',
    });

    createdQuotationId = quotation.id;
    createdCustomerId = quotation.customerId;
    expect(quotation.status).toBe('GENERATED');
    expect(quotation.customer.phone).toBe('+919876599887');
    expect(Number(quotation.totalAmount)).toBeGreaterThan(0);
    expect(quotation.convertedInvoiceId).toBeNull();

    // 2. Unapproved quotation cannot be converted without adminOverride
    await expect(
      QuotationService.convertQuotationToProductInvoice(tenantId, quotation.id)
    ).rejects.toThrow(/approval is required/i);

    // 3. Record Share Attempt
    const shared = await QuotationService.recordShareAttempt(tenantId, quotation.id, {
      shareStatus: 'SHARE_INITIATED',
      channel: 'WHATSAPP',
      recipient: '+919876500112',
    });
    expect(shared.status).toBe('AWAITING_APPROVAL');
    expect(shared.shareStatus).toBe('SHARE_INITIATED');

    // 4. Customer Online Approval via Share Token
    const approved = await QuotationService.respondByShareToken(
      quotation.shareToken!,
      'APPROVE',
      'Looks good, please proceed'
    );
    expect(approved.status).toBe('APPROVED');
    expect(approved.approvedAt).toBeTruthy();

    // 5. Convert Approved Quotation to Tax Invoice + Idempotency Check
    const stockBefore = Number(product.stockQuantity);
    const invoice1 = await QuotationService.convertQuotationToProductInvoice(tenantId, quotation.id);
    createdInvoiceId = invoice1.id;

    expect(invoice1.quotationId).toBe(quotation.id);
    expect(Number(invoice1.totalAmount)).toBeCloseTo(Number(quotation.totalAmount), 2);
    expect(invoice1.status).toBe('ISSUED');

    // Second click must return exact same invoice (no duplicate!)
    const invoice2 = await QuotationService.convertQuotationToProductInvoice(tenantId, quotation.id);
    expect(invoice2.id).toBe(invoice1.id);

    // Stock should be decremented exactly once
    const prodAfter = await prisma.product.findUnique({ where: { id: product.id } });
    expect(Number(prodAfter!.stockQuantity)).toBe(stockBefore - 1);

    // Restore stock in test cleanup
    await prisma.product.update({
      where: { id: product.id },
      data: { stockQuantity: stockBefore },
    });

    // 6. Record Payment
    const payRes = await FinanceService.recordPayment(tenantId, invoice1.id, {
      amount: Number(invoice1.totalAmount),
      paymentMethod: 'UPI',
      transactionRef: 'TEST-UPI-001',
    });
    expect(payRes.invoice.status).toBe('PAID');
    expect(Number(payRes.invoice.balanceDue)).toBe(0);

    // 7. Analytics Check
    const analytics = await QuotationService.getQuotationAnalytics(tenantId);
    expect(analytics.totalQuotations).toBeGreaterThanOrEqual(1);
    expect(analytics.convertedQuotations).toBeGreaterThanOrEqual(1);
  });
});
