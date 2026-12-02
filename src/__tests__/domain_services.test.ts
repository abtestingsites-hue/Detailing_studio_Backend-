import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { CRMService } from '../services/crmService';
import { QuotationService } from '../services/quotationService';
import { FinanceService } from '../services/financeService';
import { WorkshopService } from '../services/workshopService';
import { QCService } from '../services/qcService';
import { InventoryService } from '../services/inventoryService';

describe('AutoStudio 360 — Phase 3: Domain Services Test Suite', () => {
  let defaultTenantId: string;

  beforeAll(async () => {
    defaultTenantId = await getDefaultTenantId();
  });

  // -----------------------------------------------------------
  // 1. CRM & Lead Management Domain Services
  // -----------------------------------------------------------
  describe('Module A — CRM & Duplicate Detection', () => {
    it('should detect duplicate lead enquiry by phone and append note rather than creating duplicate', async () => {
      const phone = `+9199999${Math.floor(10000 + Math.random() * 90000)}`;

      // 1. First lead
      const res1 = await CRMService.createLead(defaultTenantId, {
        customerName: 'Aarav Patel',
        phone,
        requiredService: '5-Year Ceramic Coating',
        budget: 45000,
        source: 'META_ADS',
      });
      expect(res1.isDuplicate).toBe(false);
      expect(res1.lead.id).toBeDefined();

      // 2. Duplicate submission
      const res2 = await CRMService.createLead(defaultTenantId, {
        customerName: 'Aarav Patel',
        phone,
        requiredService: 'PPF Front Bumper Kit',
        budget: 25000,
        source: 'WEBSITE',
      });
      expect(res2.isDuplicate).toBe(true);
      expect(res2.lead.id).toBe(res1.lead.id);

      // Verify note appended
      const fetched = await prisma.lead.findUnique({ where: { id: res1.lead.id } });
      expect(fetched?.notes).toContain('Repeated Enquiry');
      expect(fetched?.priority).toBe('HIGH');

      // Clean up test lead to prevent database bloat
      await prisma.communicationLog.deleteMany({ where: { relatedId: res1.lead.id } });
      await prisma.leadActivity.deleteMany({ where: { leadId: res1.lead.id } });
      await prisma.lead.delete({ where: { id: res1.lead.id } });
    });

    it('should atomically convert lead to customer and vehicle without duplicates', async () => {
      const phone = `+9188888${Math.floor(10000 + Math.random() * 90000)}`;
      const { lead } = await CRMService.createLead(defaultTenantId, {
        customerName: 'Meera Nair',
        phone,
        vehicleType: 'CAR',
        vehicleModel: 'BMW M340i',
        requiredService: 'Full Body Matte PPF',
        budget: 180000,
      });

      const conversion = await CRMService.convertLeadToCustomer(defaultTenantId, lead.id);
      expect(conversion.success).toBe(true);
      expect(conversion.customer.name).toBe('Meera Nair');
      expect(conversion.customer.phone).toBe(phone);
      expect(conversion.vehicle.brand).toBe('BMW');
      expect(conversion.vehicle.model).toBe('BMW M340i');
      expect(conversion.lead.status).toBe('WON');
      expect(conversion.lead.convertedCustomerId).toBe(conversion.customer.id);

      // Clean up transient test records so tests remain idempotent and non-polluting
      await prisma.communicationLog.deleteMany({ where: { relatedId: { in: [conversion.customer.id, lead.id] } } });
      await prisma.vehicle.delete({ where: { id: conversion.vehicle.id } });
      await prisma.leadActivity.deleteMany({ where: { leadId: lead.id } });
      await prisma.lead.delete({ where: { id: lead.id } });
      await prisma.customer.delete({ where: { id: conversion.customer.id } });
    });
  });

  // -----------------------------------------------------------
  // 2. Quotation Decimal Financial Engine
  // -----------------------------------------------------------
  describe('Module D — Quotation Decimal Calculation Engine', () => {
    it('should accurately calculate quotation subtotal, GST (18%) and total amount without float drift', () => {
      const items = [
        { serviceName: '10H Ceramic Coating', unitPrice: 35000, quantity: 1 },
        { serviceName: 'Wheel & Caliper Coating', unitPrice: 8500, quantity: 1 },
        { serviceName: 'Glass Hydrophobic Shield', unitPrice: 4500, quantity: 1 },
      ];
      // Subtotal = 35000 + 8500 + 4500 = 48000
      // Discount = 3000
      // Taxable = 45000
      // GST 18% = 8100
      // Total = 53100
      const calc = QuotationService.calculateTotals(items, 3000, 18);

      expect(calc.subtotal.toString()).toBe('48000');
      expect(calc.discount.toString()).toBe('3000');
      expect(calc.taxable.toString()).toBe('45000');
      expect(calc.gstAmount.toString()).toBe('8100');
      expect(calc.totalAmount.toString()).toBe('53100');
    });

    it('should prevent converting an already approved quotation twice', async () => {
      // Find an approved quotation
      const approvedQuote = await prisma.quotation.findFirst({
        where: { tenantId: defaultTenantId, status: 'APPROVED' },
      });

      if (approvedQuote) {
        await expect(
          QuotationService.convertToJobCard(defaultTenantId, approvedQuote.id, {
            serviceAdvisor: 'Test Advisor',
          })
        ).rejects.toThrow('already been approved');
      }
    });
  });

  // -----------------------------------------------------------
  // 3. Workshop Workflow 10-Stage State Machine
  // -----------------------------------------------------------
  describe('Module E — Workshop Workflow State Machine Guards', () => {
    it('should allow valid sequential stage transitions', () => {
      expect(WorkshopService.isValidTransition('VEHICLE_RECEIVED', 'INITIAL_INSPECTION')).toBe(true);
      expect(WorkshopService.isValidTransition('INITIAL_INSPECTION', 'WORK_APPROVAL')).toBe(true);
      expect(WorkshopService.isValidTransition('WORK_APPROVAL', 'PREPARATION')).toBe(true);
      expect(WorkshopService.isValidTransition('PREPARATION', 'IN_PROGRESS')).toBe(true);
      expect(WorkshopService.isValidTransition('IN_PROGRESS', 'QUALITY_CHECK')).toBe(true);
      expect(WorkshopService.isValidTransition('QUALITY_CHECK', 'FINAL_INSPECTION')).toBe(true);
      expect(WorkshopService.isValidTransition('FINAL_INSPECTION', 'READY_FOR_DELIVERY')).toBe(true);
      expect(WorkshopService.isValidTransition('READY_FOR_DELIVERY', 'DELIVERED')).toBe(true);
    });

    it('should reject invalid stage bypass transitions directly to DELIVERED', async () => {
      const activeJob = await prisma.jobCard.findFirst({
        where: {
          tenantId: defaultTenantId,
          status: { in: ['VEHICLE_RECEIVED', 'INITIAL_INSPECTION', 'PREPARATION'] },
        },
      });

      if (activeJob) {
        await expect(
          WorkshopService.updateStage(defaultTenantId, activeJob.id, 'DELIVERED', 'Bypass test')
        ).rejects.toThrow('Invalid stage transition');
      }
    });
  });

  // -----------------------------------------------------------
  // 4. Quality Control (QC) & Rework Routing
  // -----------------------------------------------------------
  describe('Module F — Quality Control & Automated Rework Assignment', () => {
    it('should automatically route Job Card to REWORK_REQUIRED and create an urgent task when QC fails', async () => {
      const testJob = await prisma.jobCard.findFirst({
        where: { tenantId: defaultTenantId },
      });
      expect(testJob).toBeDefined();

      const qc = await QCService.submitInspection(defaultTenantId, testJob!.id, {
        inspectorName: 'Master Inspector Sharma',
        paintFinishPassed: false,
        coatingPassed: false,
        cleanlinessPassed: true,
        overallStatus: 'REWORK_REQUIRED',
        reworkNotes: 'Swirl mark residual visible on driver rear quarter panel.',
      });

      expect(qc.overallStatus).toBe('REWORK_REQUIRED');

      // Verify job card status updated to REWORK_REQUIRED
      const updatedJob = await prisma.jobCard.findUnique({ where: { id: testJob!.id } });
      expect(updatedJob?.status).toBe('REWORK_REQUIRED');

      // Verify urgent rework task created
      const reworkTask = await prisma.task.findFirst({
        where: { jobCardId: testJob!.id, priority: 'URGENT' },
      });
      expect(reworkTask).toBeDefined();
      expect(reworkTask?.title).toContain('REWORK REQUIRED');
    });

    it('should route Job Card to READY_FOR_DELIVERY when QC passes', async () => {
      const testJob = await prisma.jobCard.findFirst({
        where: { tenantId: defaultTenantId },
      });
      expect(testJob).toBeDefined();

      const qc = await QCService.submitInspection(defaultTenantId, testJob!.id, {
        inspectorName: 'Master Inspector Sharma',
        paintFinishPassed: true,
        coatingPassed: true,
        cleanlinessPassed: true,
        overallStatus: 'PASSED',
      });

      expect(qc.overallStatus).toBe('PASSED');

      // Verify job card status updated to READY_FOR_DELIVERY
      const updatedJob = await prisma.jobCard.findUnique({ where: { id: testJob!.id } });
      expect(updatedJob?.status).toBe('READY_FOR_DELIVERY');
    });
  });

  // -----------------------------------------------------------
  // 5. Finance GST Calculation & Payment Tracking
  // -----------------------------------------------------------
  describe('Module G — GST Calculations & Transactional Payment Receipts', () => {
    it('should compute intrastate CGST (9%) + SGST (9%) correctly', () => {
      const gst = FinanceService.calculateGST(100000, 10000, false);
      expect(gst.taxableAmount.toString()).toBe('90000');
      expect(gst.cgst.toString()).toBe('8100');
      expect(gst.sgst.toString()).toBe('8100');
      expect(gst.igst.toString()).toBe('0');
      expect(gst.totalAmount.toString()).toBe('106200');
    });

    it('should compute interstate IGST (18%) correctly', () => {
      const gst = FinanceService.calculateGST(100000, 10000, true);
      expect(gst.taxableAmount.toString()).toBe('90000');
      expect(gst.cgst.toString()).toBe('0');
      expect(gst.sgst.toString()).toBe('0');
      expect(gst.igst.toString()).toBe('16200');
      expect(gst.totalAmount.toString()).toBe('106200');
    });

    it('should reject payment amounts that exceed the outstanding balance due', async () => {
      const invoice = await prisma.invoice.findFirst({
        where: { tenantId: defaultTenantId, balanceDue: { gt: 0 } },
      });

      if (invoice) {
        const excessiveAmount = Number(invoice.balanceDue) + 50000;
        await expect(
          FinanceService.recordPayment(defaultTenantId, invoice.id, {
            amount: excessiveAmount,
          })
        ).rejects.toThrow('exceeds outstanding balance due');
      }
    });
  });

  // -----------------------------------------------------------
  // 6. Inventory Consumption & Negative Stock Prevention
  // -----------------------------------------------------------
  describe('Module H — Inventory Consumption & Stock Safety', () => {
    it('should prevent negative inventory when requested quantity exceeds available stock', async () => {
      const product = await prisma.product.findFirst({
        where: { tenantId: defaultTenantId },
      });
      const jobCard = await prisma.jobCard.findFirst({
        where: { tenantId: defaultTenantId },
      });

      expect(product).toBeDefined();
      expect(jobCard).toBeDefined();

      const excessiveQty = Number(product!.stockQuantity) + 1000;

      await expect(
        InventoryService.consumeMaterial(defaultTenantId, {
          jobCardId: jobCard!.id,
          productId: product!.id,
          quantity: excessiveQty,
        })
      ).rejects.toThrow('Insufficient warehouse stock');
    });
  });
});

