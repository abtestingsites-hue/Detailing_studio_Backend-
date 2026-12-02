import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';

describe('AutoStudio 360 — Task 1: Baseline Regression Test Suite', () => {

  it('1. System Health Check — GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('online');
    expect(res.body.app).toContain('AutoStudio 360');
  });

  it('2. Customer Live Tracking Portal — GET /api/portal/track/:token', async () => {
    // Find an existing job card with a tracking token
    const jobCard = await prisma.jobCard.findFirst({
      where: { trackingToken: { not: '' } },
      include: { customer: true, vehicle: true }
    });
    expect(jobCard).toBeDefined();

    const res = await request(app).get(`/api/portal/track/${jobCard!.trackingToken}`);
    expect(res.status).toBe(200);
    expect(res.body.jobCard).toBeDefined();
    expect(res.body.jobCard.jobCardNumber).toBe(jobCard!.jobCardNumber);
    expect(res.body.customer.name).toBe(jobCard!.customer.name);
    expect(res.body.vehicle.registrationNumber).toBe(jobCard!.vehicle.registrationNumber);
    expect(res.body.updates).toBeDefined();
    // Verify customer data boundary: none of internal updates should leak
    for (const update of res.body.updates) {
      expect(update.isCustomerVisible).toBe(true);
    }
  });

  it('3. Existing 10-Stage Workshop Workflow — GET & PATCH /api/workshop/jobcards', async () => {
    // Fetch job cards
    const listRes = await request(app).get('/api/workshop/jobcards');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    expect(listRes.body.length).toBeGreaterThan(0);

    const testJob = listRes.body[0];
    const originalStage = testJob.status;

    // Advance stage
    const nextStage = 'INITIAL_INSPECTION';
    const patchRes = await request(app)
      .patch(`/api/workshop/jobcards/${testJob.id}/stage`)
      .send({ status: nextStage, notes: 'Automated test stage change', notifyCustomer: false });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.status).toBe(nextStage);

    // Verify ProjectUpdate audit entry was created
    const updates = await prisma.projectUpdate.findMany({
      where: { jobCardId: testJob.id },
      orderBy: { createdAt: 'desc' }
    });
    expect(updates.length).toBeGreaterThan(0);
    expect(updates[0].stage).toBe(nextStage);

    // Revert stage back to preserve original state
    await prisma.jobCard.update({
      where: { id: testJob.id },
      data: { status: originalStage }
    });
  });

  it('4. Quotation Creation & GST Calculation — POST /api/quotations/quotations', async () => {
    const customer = await prisma.customer.findFirst();
    const vehicle = await prisma.vehicle.findFirst({ where: { customerId: customer!.id } });
    expect(customer).toBeDefined();

    const quotationPayload = {
      customerId: customer!.id,
      vehicleId: vehicle ? vehicle.id : null,
      discount: 1000,
      validDays: 15,
      items: [
        { serviceName: 'Ceramic Coating 9H', unitPrice: 20000, quantity: 1 },
        { serviceName: 'Windshield Protection', unitPrice: 5000, quantity: 1 }
      ]
    };

    const res = await request(app)
      .post('/api/quotations/quotations')
      .send(quotationPayload);

    expect(res.status).toBe(201);
    expect(res.body.quotationNumber).toBeDefined();
    // Subtotal: 20000 + 5000 = 25000. Discount = 1000. Taxable = 24000.
    // 18% GST of 24000 = 4320. Total = 28320.
    expect(Number(res.body.subtotal)).toBe(25000);
    expect(Number(res.body.discount)).toBe(1000);
    expect(Number(res.body.gstAmount)).toBe(4320);
    expect(Number(res.body.totalAmount)).toBe(28320);

    // Clean up created test quotation
    await prisma.quotationItem.deleteMany({ where: { quotationId: res.body.id } });
    await prisma.quotation.delete({ where: { id: res.body.id } });
  });

  it('5. GST Invoicing & Calculations — GET /api/finance/invoices', async () => {
    const res = await request(app).get('/api/finance/invoices');
    expect(res.status).toBe(200);
    expect(res.body.invoices).toBeDefined();
    expect(res.body.summary).toBeDefined();
    expect(res.body.summary.totalBilled).toBeGreaterThan(0);

    const firstInvoice = res.body.invoices[0];
    expect(firstInvoice.invoiceNumber).toBeDefined();
    expect(Number(firstInvoice.taxableAmount)).toBeGreaterThan(0);
    // Verify CGST + SGST or IGST matches tax expectations
    const totalGst = Number(firstInvoice.cgst || 0) + Number(firstInvoice.sgst || 0) + Number(firstInvoice.igst || 0);
    expect(Number(firstInvoice.totalAmount)).toBeCloseTo(Number(firstInvoice.taxableAmount) + totalGst, 1);
  });

  it('6. Payment Recording & Balance Due Adjustment — POST /api/finance/invoices/:id/payments', async () => {
    // Find an invoice with balanceDue > 0
    let invoice = await prisma.invoice.findFirst({
      where: { balanceDue: { gt: 1000 } }
    });

    if (!invoice) {
      // Pick any invoice
      invoice = await prisma.invoice.findFirst();
    }
    expect(invoice).toBeDefined();

    const previousBalance = invoice!.balanceDue;
    const paymentAmount = 500;

    const res = await request(app)
      .post(`/api/finance/invoices/${invoice!.id}/payments`)
      .send({
        amount: paymentAmount,
        paymentMethod: 'UPI',
        transactionRef: 'TEST-UPI-REF-001'
      });

    expect(res.status).toBe(201);
    expect(res.body.payment).toBeDefined();
    expect(Number(res.body.payment.amount)).toBe(paymentAmount);
    expect(Number(res.body.invoice.balanceDue)).toBe(Number(previousBalance) - paymentAmount);

    // Clean up test payment and restore invoice balance
    await prisma.payment.delete({ where: { id: res.body.payment.id } });
    await prisma.invoice.update({
      where: { id: invoice!.id },
      data: { balanceDue: previousBalance }
    });
  });

  it('7. Inventory Material Consumption — POST /api/workshop/jobcards/:id/consume-material', async () => {
    const jobCard = await prisma.jobCard.findFirst();
    const product = await prisma.product.findFirst({
      where: { stockQuantity: { gt: 5 } }
    });
    expect(jobCard).toBeDefined();
    expect(product).toBeDefined();

    const initialStock = Number(product!.stockQuantity);
    const consumeQty = 2;

    const res = await request(app)
      .post(`/api/workshop/jobcards/${jobCard!.id}/consume-material`)
      .send({
        productId: product!.id,
        quantity: consumeQty,
        notes: 'Automated test material deduction'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.updatedProduct.stockQuantity).toBe(initialStock - consumeQty);

    // Verify InventoryMovement was created
    const movement = await prisma.inventoryMovement.findFirst({
      where: {
        jobCardId: jobCard!.id,
        productId: product!.id,
        notes: 'Automated test material deduction'
      }
    });
    expect(movement).toBeDefined();
    expect(Number(movement!.quantity)).toBe(consumeQty);

    // Restore stock and clean up movement
    await prisma.inventoryMovement.delete({ where: { id: movement!.id } });
    await prisma.product.update({
      where: { id: product!.id },
      data: { stockQuantity: initialStock }
    });
  });

  it('8. Authentication Flow — POST /api/auth/login & GET /api/auth/me', async () => {
    // Test login with seeded user
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@autostudio360.com',
        password: 'admin123'
      });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('admin@autostudio360.com');

    // Test /me endpoint with token
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe('admin@autostudio360.com');
  });

});
