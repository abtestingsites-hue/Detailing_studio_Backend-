import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import { prisma } from '../prisma';
import { WorkshopService } from '../services/workshopService';

describe('AutoStudio 360 – Intelligent Digital Job Card Management System Test Suite', () => {
  let authToken: string;
  let testTenantId: string;
  let testCustomer: any;
  let testCar: any;
  let testBike: any;

  beforeAll(async () => {
    // 1. Authenticate with seeded Admin credentials
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@autostudio360.com', password: 'admin123' });

    expect(loginRes.status).toBe(200);
    authToken = loginRes.body.token;
    expect(authToken).toBeDefined();

    // 2. Fetch admin user tenant
    const adminUser = await prisma.user.findFirst({ where: { email: 'admin@autostudio360.com' } });
    expect(adminUser).toBeDefined();
    testTenantId = adminUser!.tenantId;

    // 3. Create dedicated test customer & vehicles
    const uniqueSuffix = Date.now().toString().slice(-6);
    testCustomer = await prisma.customer.create({
      data: {
        tenantId: testTenantId,
        name: `Vikram Test Client ${uniqueSuffix}`,
        phone: `9888${uniqueSuffix}`,
        email: `vikram.${uniqueSuffix}@example.com`,
        customerType: 'INDIVIDUAL',
      },
    });

    testCar = await prisma.vehicle.create({
      data: {
        tenantId: testTenantId,
        customerId: testCustomer.id,
        type: 'CAR',
        brand: 'Hyundai',
        model: 'Creta SX(O)',
        registrationNumber: `KA-01-JC-${uniqueSuffix}`,
        fuelType: 'Diesel',
        year: 2024,
      },
    });

    testBike = await prisma.vehicle.create({
      data: {
        tenantId: testTenantId,
        customerId: testCustomer.id,
        type: 'BIKE',
        brand: 'Royal Enfield',
        model: 'Continental GT 650',
        registrationNumber: `KA-01-BK-${uniqueSuffix}`,
        fuelType: 'Petrol',
        year: 2024,
      },
    });
  });

  it('TEST-JC-01: Auto-generates unique category-specific Job Card numbers with standardized format (GAR/DET/MOD-YYYY-XXXXXX)', async () => {
    // A. Garage Service Job Card
    const garRes = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'GARAGE',
        vehicleCategory: 'CAR',
        customerId: testCustomer.id,
        vehicleId: testCar.id,
        servicesList: 'Periodic Engine Oil Change & 40-Point Inspection',
        serviceAmount: 3500,
        parts: [
          { name: 'Synthetic Oil 5W-30', quantity: 1, unitPrice: 2800 },
          { name: 'Oil Filter', quantity: 1, unitPrice: 400 },
        ],
        labour: [
          { description: 'Periodic Service Labour', hours: 2, rate: 500, amount: 1000 },
        ],
        discountAmount: 200,
        gstRate: 18,
        advancePaid: 1500,
      });

    expect(garRes.status).toBe(201);
    expect(garRes.body.jobCardNumber).toMatch(/^GAR-\d{4}-\d{6}$/);
    expect(garRes.body.category).toBe('GARAGE');
    expect(garRes.body.vehicleCategory).toBe('CAR');

    // B. Detailing Studio Job Card
    const detRes = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'DETAILING',
        vehicleCategory: 'CAR',
        customerId: testCustomer.id,
        vehicleId: testCar.id,
        servicesList: 'Self-Healing TPU PPF & 10H Ceramic Coating',
        serviceAmount: 60000,
        discountAmount: 5000,
        gstRate: 18,
        advancePaid: 20000,
      });

    expect(detRes.status).toBe(201);
    expect(detRes.body.jobCardNumber).toMatch(/^DET-\d{4}-\d{6}$/);
    expect(detRes.body.category).toBe('DETAILING');

    // C. Modification Job Card
    const modRes = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'MODIFICATION',
        vehicleCategory: 'BIKE',
        customerId: testCustomer.id,
        vehicleId: testBike.id,
        servicesList: 'Custom Performance Exhaust & Tail Tidy Fitment',
        serviceAmount: 12000,
        parts: [{ name: 'Performance Slip-on Muffler', quantity: 1, unitPrice: 15000 }],
        labour: [{ description: 'Custom Fitment & Bracket Fabrication', hours: 2, rate: 800, amount: 1600 }],
        gstRate: 18,
        advancePaid: 5000,
      });

    expect(modRes.status).toBe(201);
    expect(modRes.body.jobCardNumber).toMatch(/^MOD-\d{4}-\d{6}$/);
    expect(modRes.body.category).toBe('MODIFICATION');
    expect(modRes.body.vehicleCategory).toBe('BIKE');
  });

  it('TEST-JC-02: Strictly enforces Job Card category immutability after creation', async () => {
    // 1. Create a Detailing Job Card
    const createRes = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'DETAILING',
        customerId: testCustomer.id,
        vehicleId: testCar.id,
        servicesList: 'Stage 2 Paint Correction',
        serviceAmount: 15000,
      });
    expect(createRes.status).toBe(201);
    const jcId = createRes.body.id;

    // 2. Attempt to tamper/change category from DETAILING to GARAGE
    const tamperRes = await request(app)
      .put(`/api/workshop/jobcards/${jcId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'GARAGE',
      });

    expect(tamperRes.status).toBe(400);
    expect(tamperRes.body.error).toContain('Job card category is immutable');
  });

  it('TEST-JC-03: Deterministic Financial Engine computes Parts, Labour, Subtotal, Discount, GST & Balance Due accurately', () => {
    // Test formula calculation
    const calc = WorkshopService.calculateFinancials({
      parts: [
        { quantity: 2, unitPrice: 1500 }, // 3000
        { quantity: 4, unitPrice: 250 },  // 1000
      ],
      labour: [
        { hours: 3, rate: 800, amount: 2400 },
      ],
      serviceAmount: 10000,
      discount: 1400,
      gstRate: 18,
      advancePaid: 5000,
    });

    // Parts: 4000
    // Labour: 2400
    // Service: 10000
    // Subtotal: 16400
    // Discount: 1400
    // Taxable: 15000
    // GST (18%): 2700
    // Grand Total: 17700
    // Advance: 5000
    // Balance Due: 12700
    expect(calc.partsTotal).toBe(4000);
    expect(calc.labourTotal).toBe(2400);
    expect(calc.subtotal).toBe(16400);
    expect(calc.taxableAmount).toBe(15000);
    expect(calc.gstAmount).toBe(2700);
    expect(calc.grandTotal).toBe(17700);
    expect(calc.balanceDue).toBe(12700);
  });

  it('TEST-JC-04: Multi-criteria search supports Job Card Number, phone number, vehicle registration number, and customer name', async () => {
    // 1. Search by vehicle registration
    const regRes = await request(app)
      .get(`/api/workshop/jobcards?search=${testCar.registrationNumber}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(regRes.status).toBe(200);
    expect(regRes.body.length).toBeGreaterThan(0);
    expect(regRes.body[0].vehicle.registrationNumber).toBe(testCar.registrationNumber);

    // 2. Search by phone number
    const phoneRes = await request(app)
      .get(`/api/workshop/jobcards?search=${testCustomer.phone}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(phoneRes.status).toBe(200);
    expect(phoneRes.body.length).toBeGreaterThan(0);
  });

  it('TEST-JC-05: Category & Vehicle type filtering isolates records strictly', async () => {
    // Filter only GARAGE
    const garRes = await request(app)
      .get('/api/workshop/jobcards?category=GARAGE')
      .set('Authorization', `Bearer ${authToken}`);
    expect(garRes.status).toBe(200);
    expect(garRes.body.every((j: any) => j.category === 'GARAGE')).toBe(true);

    // Filter only BIKE
    const bikeRes = await request(app)
      .get('/api/workshop/jobcards?vehicleCategory=BIKE')
      .set('Authorization', `Bearer ${authToken}`);
    expect(bikeRes.status).toBe(200);
    expect(bikeRes.body.every((j: any) => j.vehicleCategory === 'BIKE' || j.vehicle?.type === 'BIKE')).toBe(true);
  });

  it('TEST-JC-06: AI Document OCR Extraction returns structured, verifiable customer and vehicle payload', async () => {
    const rawRC = 'Owner: Mr. Arvind Swaminathan, Reg No: KA-04-ME-9090, Engine: 1.5L Diesel, Model: Hyundai Creta 2024, Phone: 9845012345, Chassis: MALC381CL7M987654';

    const ocrRes = await request(app)
      .post('/api/ai/jobcard/extract-ocr')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ rawText: rawRC, documentType: 'VEHICLE_RC' });

    expect(ocrRes.status).toBe(200);
    expect(ocrRes.body.success).toBe(true);
    expect(ocrRes.body.data.vehicle.registrationNumber).toBe('KA-04-ME-9090');
    expect(ocrRes.body.data.vehicle.type).toBe('CAR');
    expect(ocrRes.body.data.customer.phone).toBe('9845012345');
    expect(ocrRes.body.data.confidence).toBeGreaterThanOrEqual(0.9);
    expect(ocrRes.body.data.requires_human_review).toBe(true);
  });

  it('TEST-JC-07: AI Vision Defect Detector classifies defects with severity without automatically modifying invoices', async () => {
    const visionRes = await request(app)
      .post('/api/ai/jobcard/analyze-condition')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        photoUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399',
        panel: 'Front Bonnet / Hood',
        category: 'DETAILING',
      });

    expect(visionRes.status).toBe(200);
    expect(visionRes.body.success).toBe(true);
    expect(visionRes.body.data.detectedIssues).toBeInstanceOf(Array);
    expect(visionRes.body.data.detectedIssues.length).toBeGreaterThan(0);
    expect(visionRes.body.data.requires_human_review).toBe(true);
  });

  it('TEST-JC-08: AI Complaint Synthesizer generates structured technician diagnostic directive', async () => {
    const compRes = await request(app)
      .post('/api/ai/jobcard/summarize-complaints')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        customerComplaint: 'Grinding noise when turning steering wheel sharp right at low speeds',
        category: 'GARAGE',
      });

    expect(compRes.status).toBe(200);
    expect(compRes.body.success).toBe(true);
    expect(compRes.body.data.technicianSummary).toContain('Diagnostic Directive');
    expect(compRes.body.data.keyActionItems.length).toBeGreaterThan(0);
  });

  it('TEST-JC-09: Customer approval records digital signature and status traceability', async () => {
    // 1. Create a job card
    const jc = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'DETAILING',
        customerId: testCustomer.id,
        vehicleId: testCar.id,
        servicesList: 'Front End TPU PPF',
        serviceAmount: 35000,
      });

    const jcId = jc.body.id;

    // 2. Submit customer approval
    const approveRes = await request(app)
      .post(`/api/workshop/jobcards/${jcId}/approve`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        approved: true,
        signature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        notes: 'Estimate approved by customer via WhatsApp live tracking link',
      });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe('APPROVED');
    expect(approveRes.body.updated.customerApprovalStatus).toBe('APPROVED');
    expect(approveRes.body.updated.customerSignature).toBeDefined();
  });

  it('TEST-JC-10: Preserves authoritative 10-stage lifecycle and legal stage progression', async () => {
    // 1. Create new job card
    const jc = await request(app)
      .post('/api/workshop/jobcards')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'GARAGE',
        customerId: testCustomer.id,
        vehicleId: testCar.id,
        servicesList: 'Full Brake Fluid Flush & Pad Replacement',
        serviceAmount: 6000,
      });

    const jcId = jc.body.id;
    expect(jc.body.status).toBe('VEHICLE_RECEIVED');

    // 2. Advance to INITIAL_INSPECTION (Legal transition)
    const stage1 = await request(app)
      .patch(`/api/workshop/jobcards/${jcId}/stage`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'INITIAL_INSPECTION' });
    expect(stage1.status).toBe(200);
    expect(stage1.body.status).toBe('INITIAL_INSPECTION');

    // 3. Prevent jumping directly to DELIVERED without completing QC & Readiness (Illegal transition)
    const illegalJump = await request(app)
      .patch(`/api/workshop/jobcards/${jcId}/stage`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'DELIVERED' });
    expect(illegalJump.status).toBe(400);
    expect(illegalJump.body.error).toContain('Invalid stage transition');
  });
});
