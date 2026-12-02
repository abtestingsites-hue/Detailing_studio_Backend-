import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../prisma';
import { getDefaultTenantId } from '../middleware/tenant';
import { PricingEngine } from '../services/PricingEngine';
import { CRMService } from '../services/crmService';
import { CustomerService } from '../services/customerService';

describe('AutoStudio 360 — Service Catalogue, CRM & Customer 360 Upgrade Test Suite', () => {
  let tenantId: string;
  let testCustomerId1: string;
  let testCustomerId2: string;
  let testLeadId: string;

  beforeAll(async () => {
    tenantId = await getDefaultTenantId();
  });

  afterAll(async () => {
    // Teardown any remaining test entities
    if (testLeadId) {
      await prisma.leadActivity.deleteMany({ where: { leadId: testLeadId } });
      await prisma.lead.deleteMany({ where: { id: testLeadId } });
    }
    if (testCustomerId1) {
      await prisma.vehicle.deleteMany({ where: { customerId: testCustomerId1 } });
      await prisma.customer.deleteMany({ where: { id: testCustomerId1 } });
    }
    if (testCustomerId2) {
      await prisma.vehicle.deleteMany({ where: { customerId: testCustomerId2 } });
      await prisma.customer.deleteMany({ where: { id: testCustomerId2 } });
    }
  });

  // -------------------------------------------------------------
  // 1. Pricing Engine & Decimal Calculations
  // -------------------------------------------------------------
  describe('Module 1: Centralized Decimal Pricing Engine', () => {
    it('should compute exact vehicle tier pricing with zero string concatenation error', () => {
      // Base: 28,000, Labour: 6,000. If concatenated as strings, becomes 2800060000.
      const sedanResult = PricingEngine.calculateServicePrice({
        basePrice: 28000,
        labourCost: 6000,
        vehicleCategory: 'SEDAN',
        paintCondition: 'MINT',
        gstRate: 18,
      });

      // Sedan multiplier is 1.0, condition MINT is 1.0
      // Subtotal = 28000 + 6000 = 34000
      expect(sedanResult.subtotal).toBe(34000);
      expect(sedanResult.basePrice).toBe(28000);
      expect(sedanResult.labourCost).toBe(6000);
      expect(sedanResult.gstAmount).toBe(6120); // 34000 * 0.18
      expect(sedanResult.totalAmount).toBe(40120);
      expect(sedanResult.totalAmount).not.toBe('2800060000');
    });

    it('should apply SUV size multipliers and paint correction condition surcharges accurately', () => {
      const suvResult = PricingEngine.calculateServicePrice({
        basePrice: 28000,
        labourCost: 6000,
        vehicleCategory: 'MIDSIZE_SUV', // 1.25 multiplier
        paintCondition: 'SWIRLED', // 1.20 multiplier
        gstRate: 18,
      });

      // Base adjusted: 28000 * 1.25 = 35000
      // Labour adjusted: 6000 * 1.25 * 1.20 = 9000
      // Subtotal = 35000 + 9000 = 44000
      expect(suvResult.basePrice).toBe(35000);
      expect(suvResult.labourCost).toBe(9000);
      expect(suvResult.subtotal).toBe(44000);
      expect(suvResult.gstAmount).toBe(7920);
      expect(suvResult.totalAmount).toBe(51920);
    });

    it('should accurately calculate discount deductions (percentage and fixed)', () => {
      const discountedResult = PricingEngine.calculateServicePrice({
        basePrice: 50000,
        labourCost: 10000,
        vehicleCategory: 'SEDAN', // 1.0 multiplier -> base: 50000, labour: 10000 -> subtotal: 60000
        paintCondition: 'MINT', // 1.0 multiplier
        discountType: 'PERCENTAGE',
        discountValue: 10, // 10% off 60000 = 6000
        gstRate: 18,
      });

      expect(discountedResult.discountAmount).toBe(6000);
      expect(discountedResult.taxableAmount).toBe(54000); // 60000 - 6000
      expect(discountedResult.gstAmount).toBe(9720); // 54000 * 0.18
      expect(discountedResult.totalAmount).toBe(63720);
    });
  });

  // -------------------------------------------------------------
  // 2. Service Catalogue API Endpoints
  // -------------------------------------------------------------
  describe('Module 2: Service Catalogue Endpoints', () => {
    it('GET /api/services should return services with numeric serialized prices and rich metadata', async () => {
      const res = await request(app).get('/api/services');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);

      const first = res.body[0];
      expect(typeof first.basePrice).toBe('number');
      expect(typeof first.labourCost).toBe('number');
      expect(typeof first.totalPrice).toBe('number');
      expect(first.serviceCode).toBeDefined();
    });

    it('POST /api/services/calculate-price should return dynamic tiered price quote', async () => {
      const res = await request(app)
        .post('/api/services/calculate-price')
        .send({
          basePrice: 40000,
          labourCost: 8000,
          vehicleCategory: 'COMPACT_SUV',
          paintCondition: 'GOOD',
          gstRate: 18,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.subtotal).toBeGreaterThan(45000);
      expect(res.body.data.gstAmount).toBeGreaterThan(0);
      expect(res.body.data.grandTotal).toBeGreaterThan(res.body.data.subtotal);
    });
  });

  // -------------------------------------------------------------
  // 3. CRM & Lead Pipeline with Lead Activities
  // -------------------------------------------------------------
  describe('Module 3: CRM Pipeline & Activities', () => {
    it('should create lead and log activities to the timeline', async () => {
      const phone = `+9198450${Math.floor(10000 + Math.random() * 90000)}`;
      const lead = await CRMService.createLead(tenantId, {
        customerName: 'Kavitha S',
        phone,
        email: 'kavitha.test@example.com',
        city: 'Coimbatore',
        area: 'RS Puram',
        vehicleType: 'CAR',
        vehicleCategory: 'SEDAN',
        vehicleBrand: 'BMW',
        vehicleModel: '3 Series Gran Limousine',
        requiredService: 'Full Body TPU PPF',
        stage: 'NEW_ENQUIRY',
        source: 'GOOGLE_SEARCH',
        priority: 'HIGH',
      });

      testLeadId = lead.lead.id;
      expect(lead.lead.id).toBeDefined();
      expect(lead.lead.enquiryNumber).toMatch(/(AS-)?ENQ-/);

      // Add timeline activity
      const activity = await CRMService.addActivity(tenantId, testLeadId, {
        type: 'CALL',
        summary: 'Consultation call completed',
        details: 'Customer requested quotation for 10-year self-healing film.',
        author: 'Service Advisor',
      });

      expect(activity.id).toBeDefined();
      expect(activity.type).toBe('CALL');

      // Fetch lead detail workspace
      const leadDetail = await CRMService.getLeadById(tenantId, testLeadId);
      expect(leadDetail.leadActivities.length).toBeGreaterThan(0);
      expect(leadDetail.leadActivities[0].summary).toBe('Consultation call completed');
    });
  });

  // -------------------------------------------------------------
  // 4. Customer 360 & Safe Merge Tool
  // -------------------------------------------------------------
  describe('Module 4: Customer 360 Aggregator & Duplicate Consolidation', () => {
    it('should aggregate 360 customer profile and perform safe duplicate merge without data loss', async () => {
      const uniqueSuffix = Math.floor(10000 + Math.random() * 90000);
      
      // Create Primary Customer
      const primaryCust = await prisma.customer.create({
        data: {
          tenantId,
          customerCode: `AS-TEST-P-${uniqueSuffix}`,
          name: `Test Primary ${uniqueSuffix}`,
          phone: `+9197000${uniqueSuffix}`,
          city: 'Coimbatore',
          lifetimeValue: 15000,
        },
      });
      testCustomerId1 = primaryCust.id;

      // Add vehicle to primary customer
      await prisma.vehicle.create({
        data: {
          tenantId,
          customerId: primaryCust.id,
          type: 'CAR',
          brand: 'Mercedes-Benz',
          model: 'C-Class',
          registrationNumber: `TN38-TEST-${uniqueSuffix}`,
        },
      });

      // Create Secondary Duplicate Customer
      const secondaryCust = await prisma.customer.create({
        data: {
          tenantId,
          customerCode: `AS-TEST-S-${uniqueSuffix}`,
          name: `Test Secondary ${uniqueSuffix}`,
          phone: `+9197111${uniqueSuffix}`,
          city: 'Coimbatore',
          lifetimeValue: 25000,
        },
      });
      testCustomerId2 = secondaryCust.id;

      // Add vehicle to secondary customer
      await prisma.vehicle.create({
        data: {
          tenantId,
          customerId: secondaryCust.id,
          type: 'CAR',
          brand: 'Audi',
          model: 'A4',
          registrationNumber: `TN38-SEC-${uniqueSuffix}`,
        },
      });

      // Verify Customer 360 profile before merge
      const profileBefore = await CustomerService.getCustomer360(tenantId, primaryCust.id);
      expect(profileBefore.vehicles.length).toBe(1);
      expect(profileBefore.lifetimeValue).toBe(15000);

      // Perform Merge
      const mergeResult = await CustomerService.mergeCustomers(tenantId, primaryCust.id, secondaryCust.id);
      expect(mergeResult.success).toBe(true);

      // Secondary customer should be removed
      const secondaryCheck = await prisma.customer.findUnique({ where: { id: secondaryCust.id } });
      expect(secondaryCheck).toBeNull();

      // Primary customer should now have both vehicles and combined LTV
      const profileAfter = await CustomerService.getCustomer360(tenantId, primaryCust.id);
      expect(profileAfter.vehicles.length).toBe(2);
      expect(profileAfter.lifetimeValue).toBe(40000); // 15000 + 25000
    });
  });
});
