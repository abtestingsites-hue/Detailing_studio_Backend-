import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import crypto from 'crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { FinanceService } from './financeService';
import { realtimeHub } from './realtimeService';

export function normalizeIndianPhoneBackend(rawInput?: string | null): string {
  if (!rawInput || typeof rawInput !== 'string') return '';
  const cleaned = rawInput.trim();
  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';

  let target = cleaned;
  if (!hasPlus) {
    if (digits.length === 10) {
      target = `+91${digits}`;
    } else if (digits.length === 11 && digits.startsWith('0')) {
      target = `+91${digits.substring(1)}`;
    } else if (digits.length === 12 && digits.startsWith('91')) {
      target = `+${digits}`;
    }
  }
  const parsed = parsePhoneNumberFromString(target, 'IN');
  return parsed && parsed.isValid() ? parsed.number : cleaned;
}

export interface UnifiedQuotationItemInput {
  itemType?: 'PRODUCT' | 'SERVICE';
  productId?: string | null;
  serviceId?: string | null;
  serviceName?: string;
  description?: string | null;
  sku?: string | null;
  hsnSac?: string | null;
  quantity: number | string;
  unit?: string | null;
  rate?: number | string;
  discount?: number | string;
  gstRate?: number | string;
}

export interface CreateUnifiedQuotationInput {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerWhatsapp?: string;
  customerEmail?: string;
  customerGstin?: string;
  vehicleId?: string | null;
  vehicleRegNumber?: string;
  vehicleMakeModel?: string;
  branchId?: string | null;
  createdBy?: string | null;
  customerReference?: string | null;
  classification?: 'SERVICE' | 'PRODUCT_RETAIL' | 'PRODUCT_WHOLESALE' | 'MIXED';
  isInterstate?: boolean;
  isGstInclusive?: boolean;
  items: UnifiedQuotationItemInput[];
  discount?: number | string;
  notes?: string | null;
  termsConditions?: string | null;
  validDays?: number;
  status?: 'DRAFT' | 'GENERATED';
}

export interface CreateProductQuotationInput {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  classification: 'PRODUCT_RETAIL' | 'PRODUCT_WHOLESALE';
  isInterstate?: boolean;
  isGstInclusive?: boolean;
  items: Array<{
    productId: string;
    quantity: number | string;
    rate?: number | string;
    discount?: number | string;
    gstRate?: number | string;
    hsnSac?: string;
  }>;
  discount?: number | string;
  notes?: string | null;
  validDays?: number;
}

export interface QuotationLineItemInput {
  serviceName: string;
  description?: string | null;
  unitPrice: number | string;
  quantity?: number;
}

export interface CreateQuotationInput {
  customerId: string;
  vehicleId?: string | null;
  items: QuotationLineItemInput[];
  discount?: number | string;
  notes?: string | null;
  validDays?: number;
}

export interface ConvertQuotationInput {
  serviceAdvisor?: string;
  technicians?: string;
  advancePaid?: number | string;
  deliveryDays?: number;
}

function appendActivity(
  existingJson: string | null | undefined,
  action: string,
  actor: string,
  details: string,
  version = 1
): string {
  let list: Array<{ timestamp: string; action: string; actor: string; details: string; version: number }> = [];
  if (existingJson) {
    try {
      const parsed = JSON.parse(existingJson);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  list.push({
    timestamp: new Date().toISOString(),
    action,
    actor,
    details,
    version,
  });
  return JSON.stringify(list);
}

export class QuotationService {
  /**
   * Calculate quotation financial totals using Prisma Decimal arithmetic (legacy service helper)
   */
  static calculateTotals(items: QuotationLineItemInput[], discount: number | string = 0, gstRatePercent: number = 18) {
    let subtotal = new Prisma.Decimal(0);

    const calculatedItems = items.map((item) => {
      const unitPrice = new Prisma.Decimal(item.unitPrice || 0);
      const qty = item.quantity && item.quantity > 0 ? item.quantity : 1;
      const totalPrice = unitPrice.mul(qty);
      subtotal = subtotal.add(totalPrice);

      return {
        itemType: 'SERVICE',
        serviceName: item.serviceName,
        description: item.description || null,
        unitPrice,
        quantity: qty,
        taxableValue: totalPrice,
        gstRate: new Prisma.Decimal(gstRatePercent),
        gstAmount: totalPrice.mul(gstRatePercent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
        totalPrice,
      };
    });

    const discDecimal = new Prisma.Decimal(discount || 0);
    const taxable = Prisma.Decimal.max(0, subtotal.sub(discDecimal));
    const gstRate = new Prisma.Decimal(gstRatePercent).div(100);
    const gstAmount = taxable.mul(gstRate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const totalAmount = taxable.add(gstAmount);

    return {
      subtotal,
      discount: discDecimal,
      taxable,
      gstAmount,
      totalAmount,
      items: calculatedItems,
    };
  }

  /**
   * List all quotations for tenant with optional status, search, and branch filters
   */
  static async listQuotations(
    tenantId: string,
    filters?: { status?: string; search?: string; branchId?: string } | string
  ) {
    const where: Prisma.QuotationWhereInput = { tenantId };
    if (typeof filters === 'string') {
      where.status = filters;
    } else if (filters) {
      if (filters.status && filters.status !== 'ALL') where.status = filters.status;
      if (filters.branchId && filters.branchId !== 'all') where.branchId = filters.branchId;
      if (filters.search) {
        const s = filters.search.trim();
        where.OR = [
          { quotationNumber: { contains: s, mode: 'insensitive' } },
          { customer: { name: { contains: s, mode: 'insensitive' } } },
          { customer: { phone: { contains: s, mode: 'insensitive' } } },
        ];
      }
    }

    // Auto-mark expired quotations if validUntil has passed for non-finalized statuses
    const now = new Date();
    await prisma.quotation.updateMany({
      where: {
        tenantId,
        status: { in: ['DRAFT', 'GENERATED', 'SHARED', 'AWAITING_APPROVAL', 'SENT', 'VIEWED'] },
        validUntil: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });

    return prisma.quotation.findMany({
      where,
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get single quotation by ID
   */
  static async getQuotationById(tenantId: string, id: string) {
    const quotation = await prisma.quotation.findFirst({
      where: { id, tenantId },
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
    });
    if (!quotation) throw new Error('Quotation not found');
    return quotation;
  }

  /**
   * Create a new service quotation (legacy endpoint compatibility)
   */
  static async createQuotation(tenantId: string, input: CreateQuotationInput) {
    if (!input.customerId || !input.items || input.items.length === 0) {
      throw new Error('Customer and quotation line items are required');
    }

    const { subtotal, discount, taxable, gstAmount, totalAmount, items } = this.calculateTotals(
      input.items,
      input.discount
    );

    const count = await prisma.quotation.count({ where: { tenantId } });
    const quotationNumber = `QT-26-${(count + 1001).toString()}`;
    const shareToken = crypto.randomBytes(16).toString('hex');

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (input.validDays || 15));

    const halfTax = gstAmount.div(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return prisma.quotation.create({
      data: {
        tenantId,
        quotationNumber,
        customerId: input.customerId,
        vehicleId: input.vehicleId || null,
        shareToken,
        status: 'GENERATED',
        subtotal,
        discount,
        taxableAmount: taxable,
        cgst: halfTax,
        sgst: gstAmount.sub(halfTax),
        igst: new Prisma.Decimal(0),
        gstAmount,
        totalAmount,
        notes: input.notes || null,
        validUntil,
        activityHistory: appendActivity(null, 'CREATED', 'Staff', `Service quotation ${quotationNumber} created`),
        items: {
          create: items,
        },
      },
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
    });
  }

  /**
   * Unified POS Quotation Builder (Supports Products + Services, Retail + Wholesale, GST Engine, Draft or Generated)
   */
  static async createUnifiedQuotation(tenantId: string, input: CreateUnifiedQuotationInput) {
    if (!input.items || input.items.length === 0) {
      throw new Error('At least one product or service item is required for quotation');
    }

    // 1. Resolve or register customer with normalized Indian phone number
    let customerId = input.customerId;
    let vehicleId = input.vehicleId || null;

    if (!customerId) {
      const custName = input.customerName?.trim() || 'Walk-in Customer';
      const rawPhone = input.customerWhatsapp?.trim() || input.customerPhone?.trim() || '';
      const normalizedPhone = normalizeIndianPhoneBackend(rawPhone);

      if (!normalizedPhone) {
        throw new Error('Valid customer mobile / WhatsApp number is required');
      }

      let customer = await prisma.customer.findFirst({
        where: {
          tenantId,
          OR: [{ phone: normalizedPhone }, { phone: rawPhone }],
        },
      });

      if (!customer) {
        customer = await prisma.customer.create({
          data: {
            tenantId,
            name: custName,
            phone: normalizedPhone,
            whatsapp: normalizedPhone,
            email: input.customerEmail?.trim() || null,
            notes: input.customerGstin ? `GSTIN: ${input.customerGstin.trim().toUpperCase()}` : null,
            customerType: 'WALK_IN',
          },
        });
      }
      customerId = customer.id;
    }

    // Optional inline vehicle registration
    if (!vehicleId && input.vehicleRegNumber && input.vehicleRegNumber.trim()) {
      const reg = input.vehicleRegNumber.trim().toUpperCase();
      let vehicle = await prisma.vehicle.findFirst({
        where: { tenantId, registrationNumber: reg },
      });
      if (!vehicle) {
        const parts = (input.vehicleMakeModel || 'Unknown Vehicle').trim().split(' ');
        const brand = parts[0] || 'Custom';
        const model = parts.slice(1).join(' ') || 'Model';
        vehicle = await prisma.vehicle.create({
          data: {
            tenantId,
            customerId,
            registrationNumber: reg,
            brand,
            model,
            type: 'CAR',
          },
        });
      }
      vehicleId = vehicle.id;
    }

    // 2. Server-side item & GST computation
    const computed = await this.computeUnifiedItems(
      tenantId,
      input.items,
      input.classification || 'PRODUCT_RETAIL',
      Boolean(input.isInterstate),
      input.isGstInclusive,
      input.discount || 0
    );

    const count = await prisma.quotation.count({ where: { tenantId } });
    const hasService = computed.preparedItems.some((i) => i.itemType === 'SERVICE');
    const hasProduct = computed.preparedItems.some((i) => i.itemType === 'PRODUCT');
    const resolvedClassification =
      input.classification ||
      (hasService && hasProduct ? 'MIXED' : hasService ? 'SERVICE' : 'PRODUCT_RETAIL');

    const prefix =
      resolvedClassification === 'PRODUCT_WHOLESALE'
        ? 'QT-WS'
        : resolvedClassification === 'SERVICE'
        ? 'QT-SRV'
        : resolvedClassification === 'MIXED'
        ? 'QT-POS'
        : 'QT-PRD';
    const quotationNumber = `${prefix}-26-${(count + 2001).toString()}`;
    const shareToken = crypto.randomBytes(16).toString('hex');

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (input.validDays || 15));

    const targetStatus = input.status === 'DRAFT' ? 'DRAFT' : 'GENERATED';
    const actor = input.createdBy || 'POS Staff';

    const quotation = await prisma.quotation.create({
      data: {
        tenantId,
        branchId: input.branchId || null,
        quotationNumber,
        customerId,
        vehicleId,
        status: targetStatus,
        classification: resolvedClassification,
        shareToken,
        subtotal: computed.subtotal,
        discount: computed.overallDiscount,
        taxableAmount: computed.taxableAmount,
        cgst: computed.cgst,
        sgst: computed.sgst,
        igst: computed.igst,
        gstAmount: computed.totalGst,
        totalAmount: computed.totalAmount,
        isInterstate: Boolean(input.isInterstate),
        isGstInclusive: Boolean(input.isGstInclusive),
        notes: input.notes || null,
        termsConditions:
          input.termsConditions ||
          '1. Quotation valid for 15 days.\n2. Prices include applicable GST as itemized.\n3. Goods once sold/installed are subject to manufacturer warranty.',
        customerReference: input.customerReference || null,
        createdBy: actor,
        shareStatus: 'NOT_SHARED',
        validUntil,
        activityHistory: appendActivity(
          null,
          targetStatus === 'DRAFT' ? 'SAVED_DRAFT' : 'GENERATED',
          actor,
          `Quotation ${quotationNumber} ${targetStatus === 'DRAFT' ? 'saved as draft' : 'generated'} for ₹${computed.totalAmount.toFixed(2)}`
        ),
        items: {
          create: computed.preparedItems,
        },
      },
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
    });

    return quotation;
  }

  /**
   * Server-side pricing & GST calculation engine for mixed Products + Services
   */
  private static async computeUnifiedItems(
    tenantId: string,
    items: UnifiedQuotationItemInput[],
    classification: string,
    isInterstate: boolean,
    forceGstInclusive: boolean | undefined,
    overallDiscountRaw: number | string
  ) {
    const productIds = items.filter((i) => i.productId).map((i) => i.productId!);
    const serviceIds = items.filter((i) => i.serviceId).map((i) => i.serviceId!);

    const [products, services] = await Promise.all([
      productIds.length > 0
        ? prisma.product.findMany({ where: { id: { in: productIds }, tenantId } })
        : Promise.resolve([]),
      serviceIds.length > 0
        ? prisma.service.findMany({ where: { id: { in: serviceIds }, tenantId } })
        : Promise.resolve([]),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const serviceMap = new Map(services.map((s) => [s.id, s]));

    let subtotal = new Prisma.Decimal(0);
    let taxableAmount = new Prisma.Decimal(0);
    let cgst = new Prisma.Decimal(0);
    let sgst = new Prisma.Decimal(0);
    let igst = new Prisma.Decimal(0);

    const preparedItems: Array<{
      itemType: string;
      productId: string | null;
      serviceId: string | null;
      productImage: string | null;
      serviceName: string;
      description: string | null;
      sku: string | null;
      hsnSac: string;
      unitPrice: Prisma.Decimal;
      quantity: Prisma.Decimal;
      unit: string;
      discount: Prisma.Decimal;
      taxableValue: Prisma.Decimal;
      gstRate: Prisma.Decimal;
      gstAmount: Prisma.Decimal;
      totalPrice: Prisma.Decimal;
    }> = [];

    for (const item of items) {
      const qty = new Prisma.Decimal(item.quantity || 1);
      if (qty.lte(0)) throw new Error('Item quantity must be greater than zero');

      const itemDiscount = new Prisma.Decimal(item.discount || 0);

      if (item.itemType === 'SERVICE' || (item.serviceId && !item.productId)) {
        const srv = item.serviceId ? serviceMap.get(item.serviceId) : null;
        const unitPrice =
          item.rate !== undefined && item.rate !== null && item.rate !== ''
            ? new Prisma.Decimal(item.rate)
            : srv
            ? new Prisma.Decimal(srv.basePrice).add(srv.labourCost)
            : new Prisma.Decimal(0);
        const gstRate = new Prisma.Decimal(
          item.gstRate !== undefined && item.gstRate !== '' ? item.gstRate : 18
        );

        const grossLine = Prisma.Decimal.max(0, qty.mul(unitPrice).sub(itemDiscount));
        const isInclusive = Boolean(forceGstInclusive);
        let lineTaxable = grossLine;
        let lineTax = new Prisma.Decimal(0);

        if (isInclusive) {
          const factor = new Prisma.Decimal(1).add(gstRate.div(100));
          lineTaxable = grossLine.div(factor).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          lineTax = grossLine.sub(lineTaxable);
        } else {
          lineTax = lineTaxable.mul(gstRate.div(100)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        }

        subtotal = subtotal.add(qty.mul(unitPrice));
        taxableAmount = taxableAmount.add(lineTaxable);

        if (isInterstate) {
          igst = igst.add(lineTax);
        } else {
          const half = lineTax.div(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          cgst = cgst.add(half);
          sgst = sgst.add(lineTax.sub(half));
        }

        preparedItems.push({
          itemType: 'SERVICE',
          productId: null,
          serviceId: srv?.id || item.serviceId || null,
          productImage: srv?.imageUrl || null,
          serviceName: item.serviceName || srv?.name || 'Detailing Service',
          description: item.description || srv?.description || 'Studio Service',
          sku: null,
          hsnSac: item.hsnSac || '998729',
          unitPrice,
          quantity: qty,
          unit: item.unit || 'Service',
          discount: itemDiscount,
          taxableValue: lineTaxable,
          gstRate,
          gstAmount: lineTax,
          totalPrice: isInclusive ? grossLine : lineTaxable.add(lineTax),
        });
      } else {
        const prod = item.productId ? productMap.get(item.productId) : null;
        if (!prod) throw new Error(`Product ${item.productId || item.serviceName} not found`);

        let unitPrice = new Prisma.Decimal(prod.sellingPrice);
        if (classification === 'PRODUCT_WHOLESALE' && prod.wholesalePrice) {
          unitPrice = new Prisma.Decimal(prod.wholesalePrice);
        }
        if (item.rate !== undefined && item.rate !== null && item.rate !== '') {
          unitPrice = new Prisma.Decimal(item.rate);
        }

        const gstRate = new Prisma.Decimal(
          item.gstRate !== undefined && item.gstRate !== '' ? item.gstRate : prod.gstRate
        );
        const grossLine = Prisma.Decimal.max(0, qty.mul(unitPrice).sub(itemDiscount));
        const isInclusive = forceGstInclusive !== undefined ? forceGstInclusive : prod.isGstInclusive;

        let lineTaxable = grossLine;
        let lineTax = new Prisma.Decimal(0);

        if (isInclusive) {
          const factor = new Prisma.Decimal(1).add(gstRate.div(100));
          lineTaxable = grossLine.div(factor).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          lineTax = grossLine.sub(lineTaxable);
        } else {
          lineTax = lineTaxable.mul(gstRate.div(100)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        }

        subtotal = subtotal.add(qty.mul(unitPrice));
        taxableAmount = taxableAmount.add(lineTaxable);

        if (isInterstate) {
          igst = igst.add(lineTax);
        } else {
          const half = lineTax.div(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          cgst = cgst.add(half);
          sgst = sgst.add(lineTax.sub(half));
        }

        preparedItems.push({
          itemType: 'PRODUCT',
          productId: prod.id,
          serviceId: null,
          productImage: prod.imageUrl || null,
          serviceName: prod.name,
          description: item.description || `${prod.brand} • SKU: ${prod.sku}`,
          sku: prod.sku,
          hsnSac: item.hsnSac || prod.hsnCode || '3402',
          unitPrice,
          quantity: qty,
          unit: item.unit || prod.unit || 'Nos',
          discount: itemDiscount,
          taxableValue: lineTaxable,
          gstRate,
          gstAmount: lineTax,
          totalPrice: isInclusive ? grossLine : lineTaxable.add(lineTax),
        });
      }
    }

    const overallDiscount = new Prisma.Decimal(overallDiscountRaw || 0);
    const totalGst = isInterstate ? igst : cgst.add(sgst);
    const totalAmount = Prisma.Decimal.max(0, taxableAmount.add(totalGst).sub(overallDiscount));

    return {
      subtotal,
      overallDiscount,
      taxableAmount,
      cgst,
      sgst,
      igst,
      totalGst,
      totalAmount,
      preparedItems,
    };
  }

  /**
   * Update an existing editable quotation
   */
  static async updateUnifiedQuotation(
    tenantId: string,
    quotationId: string,
    input: Partial<CreateUnifiedQuotationInput> & { actor?: string }
  ) {
    const existing = await prisma.quotation.findFirst({
      where: { id: quotationId, tenantId },
      include: { items: true },
    });
    if (!existing) throw new Error('Quotation not found');
    if (['CONVERTED_TO_INVOICE', 'CANCELLED'].includes(existing.status)) {
      throw new Error(`Cannot edit a quotation with status ${existing.status}`);
    }

    const nextVersion = (existing.version || 1) + 1;
    const isInterstate = input.isInterstate !== undefined ? input.isInterstate : existing.isInterstate;
    const isGstInclusive = input.isGstInclusive !== undefined ? input.isGstInclusive : existing.isGstInclusive;
    const classification = input.classification || existing.classification;
    const discount = input.discount !== undefined ? input.discount : existing.discount.toString();

    const itemsToCompute: UnifiedQuotationItemInput[] =
      input.items && input.items.length > 0
        ? input.items
        : existing.items.map((i) => ({
            itemType: (i.itemType as 'PRODUCT' | 'SERVICE') || 'PRODUCT',
            productId: i.productId,
            serviceId: i.serviceId,
            serviceName: i.serviceName,
            description: i.description,
            sku: i.sku,
            hsnSac: i.hsnSac,
            quantity: i.quantity.toString(),
            unit: i.unit || 'Nos',
            rate: i.unitPrice.toString(),
            discount: i.discount.toString(),
            gstRate: i.gstRate.toString(),
          }));

    const computed = await this.computeUnifiedItems(
      tenantId,
      itemsToCompute,
      classification,
      Boolean(isInterstate),
      isGstInclusive,
      discount
    );

    const newStatus = input.status || (existing.status === 'DRAFT' ? 'DRAFT' : existing.status);
    const actor = input.actor || 'POS Staff';

    return prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId } });
      return tx.quotation.update({
        where: { id: quotationId },
        data: {
          classification,
          status: newStatus,
          isInterstate: Boolean(isInterstate),
          isGstInclusive: Boolean(isGstInclusive),
          subtotal: computed.subtotal,
          discount: computed.overallDiscount,
          taxableAmount: computed.taxableAmount,
          cgst: computed.cgst,
          sgst: computed.sgst,
          igst: computed.igst,
          gstAmount: computed.totalGst,
          totalAmount: computed.totalAmount,
          notes: input.notes !== undefined ? input.notes : existing.notes,
          termsConditions: input.termsConditions !== undefined ? input.termsConditions : existing.termsConditions,
          customerReference: input.customerReference !== undefined ? input.customerReference : existing.customerReference,
          version: nextVersion,
          activityHistory: appendActivity(
            existing.activityHistory,
            'UPDATED',
            actor,
            `Quotation updated to v${nextVersion} (₹${computed.totalAmount.toFixed(2)})`,
            nextVersion
          ),
          items: {
            create: computed.preparedItems,
          },
        },
        include: {
          customer: true,
          vehicle: true,
          items: true,
        },
      });
    });
  }

  /**
   * Duplicate an existing quotation as a new DRAFT
   */
  static async duplicateQuotation(tenantId: string, quotationId: string, actor = 'POS Staff') {
    const source = await prisma.quotation.findFirst({
      where: { id: quotationId, tenantId },
      include: { items: true },
    });
    if (!source) throw new Error('Source quotation not found');

    const count = await prisma.quotation.count({ where: { tenantId } });
    const quotationNumber = `QT-DUP-26-${(count + 2001).toString()}`;
    const shareToken = crypto.randomBytes(16).toString('hex');
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 15);

    return prisma.quotation.create({
      data: {
        tenantId,
        branchId: source.branchId,
        quotationNumber,
        customerId: source.customerId,
        vehicleId: source.vehicleId,
        status: 'DRAFT',
        classification: source.classification,
        shareToken,
        subtotal: source.subtotal,
        discount: source.discount,
        taxableAmount: source.taxableAmount,
        cgst: source.cgst,
        sgst: source.sgst,
        igst: source.igst,
        gstAmount: source.gstAmount,
        totalAmount: source.totalAmount,
        isInterstate: source.isInterstate,
        isGstInclusive: source.isGstInclusive,
        notes: source.notes,
        termsConditions: source.termsConditions,
        customerReference: source.customerReference,
        createdBy: actor,
        shareStatus: 'NOT_SHARED',
        validUntil,
        activityHistory: appendActivity(
          null,
          'DUPLICATED',
          actor,
          `Duplicated from ${source.quotationNumber}`
        ),
        items: {
          create: source.items.map((i) => ({
            itemType: i.itemType,
            productId: i.productId,
            serviceId: i.serviceId,
            productImage: i.productImage,
            serviceName: i.serviceName,
            description: i.description,
            sku: i.sku,
            hsnSac: i.hsnSac,
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            unit: i.unit,
            discount: i.discount,
            taxableValue: i.taxableValue,
            gstRate: i.gstRate,
            gstAmount: i.gstAmount,
            totalPrice: i.totalPrice,
          })),
        },
      },
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
    });
  }

  /**
   * Record sharing state honestly (PREPARED, SHARE_INITIATED, SENT, FAILED)
   */
  static async recordShareAttempt(
    tenantId: string,
    quotationId: string,
    opts: { shareStatus: string; channel?: string; recipient?: string; actor?: string; pdfUrl?: string }
  ) {
    const q = await prisma.quotation.findFirst({ where: { id: quotationId, tenantId }, include: { customer: true } });
    if (!q) throw new Error('Quotation not found');

    const nextStatus =
      ['DRAFT', 'GENERATED'].includes(q.status) && opts.shareStatus !== 'FAILED'
        ? 'AWAITING_APPROVAL'
        : q.status;

    const updated = await prisma.quotation.update({
      where: { id: quotationId },
      data: {
        status: nextStatus,
        shareStatus: opts.shareStatus,
        sharedAt: new Date(),
        pdfUrl: opts.pdfUrl || q.pdfUrl,
        activityHistory: appendActivity(
          q.activityHistory,
          `SHARE_${opts.shareStatus}`,
          opts.actor || 'POS Staff',
          `Channel: ${opts.channel || 'WHATSAPP'} | Recipient: ${opts.recipient || q.customer.phone} | State: ${opts.shareStatus}`,
          q.version
        ),
      },
      include: { customer: true, vehicle: true, items: true },
    });

    await prisma.communicationLog.create({
      data: {
        tenantId,
        recipient: opts.recipient || q.customer.phone,
        channel: opts.channel || 'WHATSAPP',
        template: 'quotation_shared',
        content: `Quotation ${q.quotationNumber} (₹${q.totalAmount}) share state: ${opts.shareStatus}`,
        status: opts.shareStatus === 'SENT' ? 'SENT' : opts.shareStatus,
        relatedId: q.id,
      },
    });

    return updated;
  }

  /**
   * Approve Quotation (Staff manual approval or Admin override)
   */
  static async approveQuotation(
    tenantId: string,
    quotationId: string,
    opts: { method?: string; actor?: string; notes?: string }
  ) {
    const q = await prisma.quotation.findFirst({ where: { id: quotationId, tenantId } });
    if (!q) throw new Error('Quotation not found');
    if (['CONVERTED_TO_INVOICE', 'CANCELLED'].includes(q.status)) {
      throw new Error(`Cannot approve quotation in status ${q.status}`);
    }

    return prisma.quotation.update({
      where: { id: quotationId },
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedBy: opts.actor || 'Authorized Staff',
        approvalMethod: opts.method || 'WHATSAPP',
        activityHistory: appendActivity(
          q.activityHistory,
          'APPROVED',
          opts.actor || 'Authorized Staff',
          `Approved via ${opts.method || 'WHATSAPP'}${opts.notes ? `: ${opts.notes}` : ''}`,
          q.version
        ),
      },
      include: { customer: true, vehicle: true, items: true },
    });
  }

  /**
   * Reject Quotation
   */
  static async rejectQuotation(
    tenantId: string,
    quotationId: string,
    opts: { reason?: string; actor?: string }
  ) {
    const q = await prisma.quotation.findFirst({ where: { id: quotationId, tenantId } });
    if (!q) throw new Error('Quotation not found');
    if (['CONVERTED_TO_INVOICE', 'CANCELLED'].includes(q.status)) {
      throw new Error(`Cannot reject quotation in status ${q.status}`);
    }

    return prisma.quotation.update({
      where: { id: quotationId },
      data: {
        status: 'REJECTED',
        rejectedAt: new Date(),
        rejectionReason: opts.reason || 'Customer declined quotation',
        activityHistory: appendActivity(
          q.activityHistory,
          'REJECTED',
          opts.actor || 'POS Staff',
          `Rejected: ${opts.reason || 'Customer declined quotation'}`,
          q.version
        ),
      },
      include: { customer: true, vehicle: true, items: true },
    });
  }

  /**
   * Cancel Quotation
   */
  static async cancelQuotation(
    tenantId: string,
    quotationId: string,
    opts: { reason?: string; actor?: string }
  ) {
    const q = await prisma.quotation.findFirst({ where: { id: quotationId, tenantId } });
    if (!q) throw new Error('Quotation not found');
    if (q.status === 'CONVERTED_TO_INVOICE' || q.convertedInvoiceId) {
      throw new Error('Cannot cancel a quotation already converted to an invoice');
    }

    return prisma.quotation.update({
      where: { id: quotationId },
      data: {
        status: 'CANCELLED',
        activityHistory: appendActivity(
          q.activityHistory,
          'CANCELLED',
          opts.actor || 'POS Staff',
          `Cancelled: ${opts.reason || 'Cancelled by staff'}`,
          q.version
        ),
      },
      include: { customer: true, vehicle: true, items: true },
    });
  }

  /**
   * Public Customer Online Approval / Rejection via shareToken
   */
  static async respondByShareToken(
    shareToken: string,
    action: 'APPROVE' | 'REJECT',
    comment?: string
  ) {
    const q = await prisma.quotation.findUnique({
      where: { shareToken },
      include: { customer: true, vehicle: true, items: true },
    });
    if (!q) throw new Error('Quotation link is invalid');
    if (['CONVERTED_TO_INVOICE', 'CANCELLED', 'EXPIRED'].includes(q.status)) {
      throw new Error(`This quotation is ${q.status.toLowerCase()} and can no longer be modified`);
    }
    if (new Date(q.validUntil) < new Date()) {
      await prisma.quotation.update({ where: { id: q.id }, data: { status: 'EXPIRED' } });
      throw new Error('This quotation has expired');
    }

    const isApprove = action === 'APPROVE';
    return prisma.quotation.update({
      where: { id: q.id },
      data: {
        status: isApprove ? 'APPROVED' : 'REJECTED',
        approvedAt: isApprove ? new Date() : q.approvedAt,
        approvedBy: isApprove ? q.customer.name : q.approvedBy,
        approvalMethod: isApprove ? 'ONLINE_LINK' : q.approvalMethod,
        rejectedAt: !isApprove ? new Date() : q.rejectedAt,
        rejectionReason: !isApprove ? (comment || 'Declined by customer online') : q.rejectionReason,
        activityHistory: appendActivity(
          q.activityHistory,
          isApprove ? 'CUSTOMER_APPROVED_ONLINE' : 'CUSTOMER_REJECTED_ONLINE',
          q.customer.name,
          `${isApprove ? 'Approved' : 'Rejected'} online via secure link${comment ? ` (${comment})` : ''}`,
          q.version
        ),
      },
      include: {
        customer: { select: { name: true, phone: true } },
        vehicle: true,
        items: true,
        tenant: {
          select: {
            name: true,
            code: true,
            settings: { select: { phone: true, email: true, companyName: true, gstin: true, address: true } },
          },
        },
      },
    });
  }

  /**
   * Convert an approved quotation into an active workshop Job Card
   */
  static async convertToJobCard(tenantId: string, quotationId: string, options: ConvertQuotationInput = {}) {
    const quotation = await prisma.quotation.findFirst({
      where: { id: quotationId, tenantId },
      include: {
        customer: true,
        vehicle: true,
        items: true,
      },
    });

    if (!quotation) throw new Error('Quotation not found');
    if (quotation.status === 'CONVERTED_TO_INVOICE') {
      throw new Error('Quotation has already been converted');
    }
    if (!quotation.vehicleId) {
      throw new Error('Vehicle assignment is required on quotation to create a Job Card');
    }

    return prisma.$transaction(async (tx) => {
      const jcCount = await tx.jobCard.count({ where: { tenantId } });
      const jobCardNumber = `JC-26-${(jcCount + 2001).toString()}`;
      const trackingToken = crypto.randomBytes(16).toString('hex');

      const delivery = new Date();
      delivery.setDate(delivery.getDate() + (options.deliveryDays || 3));
      const advance = new Prisma.Decimal(options.advancePaid || 0);
      const servicesList = quotation.items.map((i) => i.serviceName).join(', ');

      const serviceItemsData: any[] = [];
      for (const item of quotation.items) {
        const matchedService = await tx.service.findFirst({
          where: { tenantId, name: { contains: item.serviceName, mode: 'insensitive' } },
        });

        const fallbackCat = matchedService?.category || (quotation.vehicle?.type === 'BIKE' ? 'BIKE_DETAILING' : 'CAR_DETAILING');
        const fallbackImg = matchedService?.imageUrl || `/images/services/fallback_${fallbackCat.toLowerCase()}.svg`;

        serviceItemsData.push({
          serviceId: matchedService?.id || null,
          serviceName: item.serviceName,
          category: fallbackCat,
          imageUrl: fallbackImg,
          description: item.description || matchedService?.description || 'Studio detailing execution',
          productBrand: matchedService?.brands ? (typeof matchedService.brands === 'string' ? JSON.parse(matchedService.brands)[0] : 'AutoStudio Professional') : 'AutoStudio Certified',
          package: 'Professional Package',
          labourCharge: matchedService ? matchedService.labourCost : new Prisma.Decimal(item.unitPrice).mul(0.3).toDecimalPlaces(2),
          materialCharge: matchedService ? matchedService.basePrice : new Prisma.Decimal(item.unitPrice).mul(0.7).toDecimalPlaces(2),
          warranty: matchedService ? `${matchedService.warrantyMonths} Months Coverage` : '12 Months Studio Shield',
          status: 'PENDING',
          checklist: matchedService?.processSteps || JSON.stringify([
            { step: 'Decontamination & Pre-inspection', completed: false },
            { step: 'Core Application & Curing', completed: false },
            { step: 'Quality Assurance & Delivery Clean', completed: false },
          ]),
          assignedTechnician: options.technicians ? options.technicians.split(',')[0].trim() : 'Ravi Sharma',
        });
      }

      const jobCard = await tx.jobCard.create({
        data: {
          tenantId,
          jobCardNumber,
          trackingToken,
          customerId: quotation.customerId,
          vehicleId: quotation.vehicleId!,
          serviceAdvisor: options.serviceAdvisor || 'Service Advisor Lead',
          technicians: options.technicians || 'Ravi Sharma, Suresh K',
          status: 'VEHICLE_RECEIVED',
          priority: 'HIGH',
          servicesList,
          estimatedCost: quotation.totalAmount,
          advancePaid: advance,
          estimatedDeliveryDate: delivery,
          customerNotes: quotation.notes,
          serviceItems: { create: serviceItemsData },
          tasks: {
            create: [
              {
                title: 'Detailed Vehicle Receiving & Damage Inspection',
                description: 'Record baseline photos, paint depth readings and initial scratch mapping.',
                assignedTo: options.technicians ? options.technicians.split(',')[0].trim() : 'Suresh K',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
              },
            ],
          },
        },
        include: {
          customer: true,
          vehicle: true,
          serviceItems: true,
          tasks: true,
          projectUpdates: true,
        },
      });

      await tx.quotation.update({
        where: { id: quotationId },
        data: { status: 'APPROVED' },
      });

      return jobCard;
    });
  }

  /**
   * Create Product Quotation (legacy product-only endpoint compatibility)
   */
  static async createProductQuotation(tenantId: string, input: CreateProductQuotationInput) {
    return this.createUnifiedQuotation(tenantId, {
      customerId: input.customerId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      classification: input.classification,
      isInterstate: input.isInterstate,
      isGstInclusive: input.isGstInclusive,
      items: input.items.map((i) => ({
        itemType: 'PRODUCT',
        productId: i.productId,
        quantity: i.quantity,
        rate: i.rate,
        discount: i.discount,
        gstRate: i.gstRate,
        hsnSac: i.hsnSac,
      })),
      discount: input.discount,
      notes: input.notes,
      validDays: input.validDays,
      status: 'GENERATED',
    });
  }

  /**
   * Atomic & Idempotent Conversion of Approved Quotation (Products & Services) to Tax Invoice
   */
  static async convertQuotationToProductInvoice(
    tenantId: string,
    quotationId: string,
    options: {
      payment?: { paymentMethod: string; amountPaid: number | string; transactionRef?: string };
      adminOverride?: boolean;
      actor?: string;
    } = {}
  ) {
    return prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.findFirst({
        where: { id: quotationId, tenantId },
        include: {
          customer: true,
          vehicle: true,
          items: true,
        },
      });

      if (!quotation) throw new Error('Quotation not found');

      // Idempotency guard: if already converted, return existing invoice instead of duplicating
      if (quotation.convertedInvoiceId) {
        const existingInv = await tx.invoice.findFirst({
          where: { id: quotation.convertedInvoiceId, tenantId },
          include: { customer: true, items: true, payments: true },
        });
        if (existingInv) {
          return existingInv;
        }
      }
      const existingLinkedInv = await tx.invoice.findFirst({
        where: { quotationId: quotation.id, tenantId },
        include: { customer: true, items: true, payments: true },
      });
      if (existingLinkedInv) {
        return existingLinkedInv;
      }

      if (quotation.status === 'CANCELLED' || quotation.status === 'REJECTED' || quotation.status === 'EXPIRED') {
        throw new Error(`Cannot convert a ${quotation.status} quotation to an invoice`);
      }

      if (quotation.status !== 'APPROVED' && !options.adminOverride) {
        throw new Error('Customer approval is required before converting this quotation to an invoice');
      }

      // Validate and deduct stock for all PRODUCT items
      for (const item of quotation.items) {
        if (item.itemType !== 'SERVICE' && item.productId) {
          const prod = await tx.product.findUnique({ where: { id: item.productId } });
          if (!prod) throw new Error(`Product "${item.serviceName}" no longer exists`);
          if (prod.stockQuantity.lt(item.quantity)) {
            throw new Error(
              `Insufficient stock for "${item.serviceName}"! Available: ${prod.stockQuantity} ${prod.unit}, Quoted: ${item.quantity}`
            );
          }

          const newStock = prod.stockQuantity.sub(item.quantity);
          await tx.product.update({
            where: { id: prod.id },
            data: { stockQuantity: newStock },
          });

          await tx.inventoryMovement.create({
            data: {
              tenantId,
              productId: prod.id,
              type: 'PRODUCT_SALE',
              movementType: 'PRODUCT_SALE',
              quantity: item.quantity,
              beforeQuantity: prod.stockQuantity,
              afterQuantity: newStock,
              unit: prod.unit,
              costPerUnit: prod.purchasePrice,
              referenceId: quotation.id,
              notes: `Sold via Quotation ${quotation.quotationNumber} by ${options.actor || 'POS Staff'}`,
            },
          });
        }
      }

      const prefix =
        quotation.classification === 'PRODUCT_WHOLESALE'
          ? 'INV-WS'
          : quotation.classification === 'SERVICE'
          ? 'INV-SRV'
          : 'INV-POS';
      const invCount = await tx.invoice.count({ where: { tenantId } });
      const invoiceNumber = `${prefix}-26-${(invCount + 6001).toString()}`;

      const amountPaid =
        options.payment && options.payment.amountPaid
          ? new Prisma.Decimal(options.payment.amountPaid)
          : new Prisma.Decimal(0);
      const balanceDue = Prisma.Decimal.max(0, quotation.totalAmount.sub(amountPaid));
      const invStatus = balanceDue.lte(0)
        ? 'PAID'
        : amountPaid.gt(0)
        ? 'PARTIALLY_PAID'
        : 'ISSUED';

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (quotation.classification === 'PRODUCT_WHOLESALE' ? 15 : 3));

      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          branchId: quotation.branchId,
          invoiceNumber,
          classification: quotation.classification || 'PRODUCT_RETAIL',
          billingType: quotation.classification === 'PRODUCT_WHOLESALE' ? 'WHOLESALE' : 'RETAIL',
          quotationId: quotation.id,
          customerId: quotation.customerId,
          subtotal: quotation.subtotal,
          discount: quotation.discount,
          taxableAmount: quotation.taxableAmount,
          cgst: quotation.cgst,
          sgst: quotation.sgst,
          igst: quotation.igst,
          totalAmount: quotation.totalAmount,
          advanceAdjusted: amountPaid,
          balanceDue,
          status: invStatus,
          isGstInclusive: quotation.isGstInclusive,
          termsConditions: quotation.termsConditions,
          dueDate,
          items: {
            create: quotation.items.map((i) => ({
              productId: i.productId || null,
              productImage: i.productImage || null,
              description: i.sku ? `${i.serviceName} (${i.sku})` : i.serviceName,
              hsnSac: i.hsnSac || (i.itemType === 'SERVICE' ? '998729' : '3402'),
              quantity: i.quantity,
              unit: i.unit || 'Nos',
              rate: i.unitPrice,
              discount: i.discount,
              gstRate: i.gstRate,
              taxAmount: i.gstAmount,
              amount: i.totalPrice,
            })),
          },
        },
        include: {
          customer: true,
          items: true,
          payments: true,
        },
      });

      if (amountPaid.gt(0) && options.payment) {
        const pCount = await tx.payment.count({ where: { tenantId } });
        const paymentNumber = `RCP-26-${(pCount + 3001).toString()}`;
        await tx.payment.create({
          data: {
            tenantId,
            branchId: quotation.branchId,
            paymentNumber,
            invoiceId: invoice.id,
            customerId: quotation.customerId,
            amount: amountPaid,
            status: 'SUCCESS',
            paymentMethod: options.payment.paymentMethod || 'UPI',
            transactionRef:
              options.payment.transactionRef ||
              `POS-${Math.floor(100000 + Math.random() * 900000)}`,
            notes: `Initial payment upon converting Quotation ${quotation.quotationNumber}`,
          },
        });
      }

      await tx.quotation.update({
        where: { id: quotation.id },
        data: {
          status: 'CONVERTED_TO_INVOICE',
          convertedInvoiceId: invoice.id,
          approvalMethod:
            quotation.status !== 'APPROVED' && options.adminOverride
              ? 'ADMIN_OVERRIDE'
              : quotation.approvalMethod,
          approvedAt: quotation.approvedAt || new Date(),
          approvedBy: quotation.approvedBy || options.actor || 'Admin Override',
          activityHistory: appendActivity(
            quotation.activityHistory,
            'CONVERTED_TO_INVOICE',
            options.actor || 'POS Staff',
            `Converted to Tax Invoice ${invoice.invoiceNumber}${options.adminOverride ? ' (Admin Override)' : ''}`,
            quotation.version
          ),
        },
      });

      realtimeHub.broadcast({
        type: 'INVOICE_CREATED',
        tenantId,
        data: {
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          quotationNumber: quotation.quotationNumber,
          classification: invoice.classification,
          totalAmount: Number(invoice.totalAmount),
          customerName: invoice.customer?.name,
        },
        timestamp: new Date().toISOString(),
      });

      return invoice;
    });
  }

  /**
   * Public View for Customer WhatsApp/Email shared link (Sanitized - no internal admin fields)
   */
  static async getQuotationByShareToken(shareToken: string) {
    const quotation = await prisma.quotation.findUnique({
      where: { shareToken },
      include: {
        customer: { select: { name: true, phone: true, whatsapp: true } },
        vehicle: { select: { registrationNumber: true, brand: true, model: true, type: true } },
        items: true,
        tenant: {
          select: {
            name: true,
            code: true,
            settings: {
              select: {
                phone: true,
                email: true,
                companyName: true,
                gstin: true,
                address: true,
              },
            },
          },
        },
      },
    });

    if (!quotation) throw new Error('Quotation link is invalid or expired');

    return {
      id: quotation.id,
      quotationNumber: quotation.quotationNumber,
      status: quotation.status,
      classification: quotation.classification,
      version: quotation.version,
      subtotal: quotation.subtotal,
      discount: quotation.discount,
      taxableAmount: quotation.taxableAmount,
      cgst: quotation.cgst,
      sgst: quotation.sgst,
      igst: quotation.igst,
      gstAmount: quotation.gstAmount,
      totalAmount: quotation.totalAmount,
      isInterstate: quotation.isInterstate,
      notes: quotation.notes,
      termsConditions: quotation.termsConditions,
      validUntil: quotation.validUntil,
      approvedAt: quotation.approvedAt,
      rejectedAt: quotation.rejectedAt,
      createdAt: quotation.createdAt,
      customer: quotation.customer,
      vehicle: quotation.vehicle,
      items: quotation.items,
      tenant: quotation.tenant,
    };
  }

  /**
   * Quotation & POS Revenue Analytics (Strictly separates Quotations from Realized Revenue)
   */
  static async getQuotationAnalytics(tenantId: string, branchId?: string) {
    const qWhere: Prisma.QuotationWhereInput = { tenantId };
    const invWhere: Prisma.InvoiceWhereInput = { tenantId, status: { not: 'CANCELLED' } };
    if (branchId && branchId !== 'all') {
      qWhere.branchId = branchId;
      invWhere.branchId = branchId;
    }

    const [quotations, invoices, finMetrics] = await Promise.all([
      prisma.quotation.findMany({ where: qWhere }),
      prisma.invoice.findMany({ where: invWhere }),
      FinanceService.calculateFinancialMetrics(tenantId, {
        branchId: branchId && branchId !== 'all' ? branchId : undefined,
      }),
    ]);

    const totalQuotations = quotations.length;
    const quotationsShared = quotations.filter((q) => q.sharedAt !== null || ['SHARED', 'AWAITING_APPROVAL', 'APPROVED', 'CONVERTED_TO_INVOICE'].includes(q.status)).length;
    const pendingApprovals = quotations.filter((q) => ['GENERATED', 'SHARED', 'AWAITING_APPROVAL', 'SENT', 'VIEWED'].includes(q.status)).length;
    const approvedQuotations = quotations.filter((q) => ['APPROVED', 'CONVERTED_TO_INVOICE'].includes(q.status)).length;
    const rejectedQuotations = quotations.filter((q) => q.status === 'REJECTED').length;
    const expiredQuotations = quotations.filter((q) => q.status === 'EXPIRED').length;
    const convertedQuotations = quotations.filter((q) => q.status === 'CONVERTED_TO_INVOICE' || Boolean(q.convertedInvoiceId)).length;

    const eligibleForConversion = quotations.filter((q) => q.status !== 'DRAFT' && q.status !== 'CANCELLED').length;
    const conversionRate =
      eligibleForConversion > 0
        ? Math.round((convertedQuotations / eligibleForConversion) * 100)
        : 0;

    let serviceRevenue = new Prisma.Decimal(0);
    let productRevenue = new Prisma.Decimal(0);
    for (const inv of invoices) {
      if (inv.classification === 'SERVICE') {
        serviceRevenue = serviceRevenue.add(inv.totalAmount);
      } else {
        productRevenue = productRevenue.add(inv.totalAmount);
      }
    }

    return {
      totalQuotations,
      quotationsShared,
      pendingApprovals,
      approvedQuotations,
      rejectedQuotations,
      expiredQuotations,
      convertedQuotations,
      conversionRate,
      totalInvoicedValue: finMetrics.totalInvoiceValue,
      collectedPayments: finMetrics.netCollections,
      pendingPayments: finMetrics.outstandingReceivables,
      serviceRevenue: Number(serviceRevenue),
      productRevenue: Number(productRevenue),
    };
  }
}
