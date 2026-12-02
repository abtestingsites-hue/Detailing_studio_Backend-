import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { realtimeHub } from './realtimeService';

export interface ConsumeMaterialInput {
  jobCardId: string;
  productId: string;
  quantity: number | string;
  notes?: string;
  technicianName?: string;
  userId?: string;
  batchId?: string;
}

export interface StockAdjustmentInput {
  productId: string;
  adjustmentType: 'COUNT_DISCREPANCY' | 'DAMAGE' | 'EXPIRY' | 'THEFT' | 'RETURN' | 'CORRECTION' | 'SCRAP' | 'OTHER';
  newQuantity?: number | string;
  quantityChange?: number | string;
  notes: string;
  userId?: string;
  batchId?: string;
}

export interface CreateProductInput {
  sku: string;
  name: string;
  category?: string;
  categoryId?: string;
  brand?: string;
  brandId?: string;
  description?: string;
  purchasePrice?: number | string;
  sellingPrice?: number | string;
  wholesalePrice?: number | string;
  minWholesaleQty?: number | string;
  maxDiscountPercent?: number | string;
  gstRate?: number | string;
  hsnCode?: string;
  isGstInclusive?: boolean;
  stockQuantity?: number | string;
  minStockLevel?: number | string;
  unit?: string;
  location?: string;
  barcode?: string;
  ppfSeries?: string;
  ppfFilmType?: string;
  ppfFinish?: string;
  ppfRollWidthMm?: number | string;
  ppfRollLengthM?: number | string;
  ppfThicknessMicrons?: number | string;
  ppfWarrantyYears?: number | string;
}

export interface UpsertAlertRuleInput {
  id?: string;
  alertType: 'CATEGORY' | 'PRODUCT';
  categoryId?: string;
  productId?: string;
  minStockQuantity: number | string;
  unit: string;
  alertSeverity?: 'LOW' | 'CRITICAL' | 'OUT_OF_STOCK';
  alertFrequency?: 'IMMEDIATE' | 'DAILY' | 'WEEKLY';
  reorderQuantity?: number | string;
  enabled?: boolean;
}

export class InventoryService {
  /**
   * List inventory products with valuation metrics and stock alerts
   */
  static async listProducts(tenantId: string, options: { search?: string; category?: string; brand?: string; lowStock?: boolean } = {}) {
    const where: Prisma.ProductWhereInput = { tenantId };

    if (options.category) {
      where.OR = [
        { category: { equals: options.category, mode: 'insensitive' } },
        { productCategory: { name: { equals: options.category, mode: 'insensitive' } } },
      ];
    }
    if (options.brand) {
      where.brand = { equals: options.brand, mode: 'insensitive' };
    }
    if (options.search) {
      where.OR = [
        { name: { contains: options.search, mode: 'insensitive' } },
        { sku: { contains: options.search, mode: 'insensitive' } },
        { brand: { contains: options.search, mode: 'insensitive' } },
        { barcode: { contains: options.search, mode: 'insensitive' } },
      ];
    }

    const allProducts = await prisma.product.findMany({
      where,
      include: {
        productCategory: true,
        productBrand: true,
        batches: {
          where: { quantity: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
        },
        alertRules: true,
      },
      orderBy: { name: 'asc' },
    });

    let totalValuation = new Prisma.Decimal(0);
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const enrichedProducts = allProducts.map((p) => {
      const currentStock = Number(p.stockQuantity);
      const minStock = Number(p.minStockLevel || 5);
      const isOut = currentStock <= 0;
      const isLow = currentStock <= minStock;

      if (isOut) {
        outOfStockCount++;
      } else if (isLow) {
        lowStockCount++;
      }

      const itemValuation = p.stockQuantity.mul(p.purchasePrice);
      totalValuation = totalValuation.add(itemValuation);

      let stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'CRITICAL' | 'OUT_OF_STOCK' = 'IN_STOCK';
      if (isOut) {
        stockStatus = 'OUT_OF_STOCK';
      } else if (currentStock <= minStock * 0.4) {
        stockStatus = 'CRITICAL';
      } else if (isLow) {
        stockStatus = 'LOW_STOCK';
      }

      return {
        ...p,
        stockStatus,
        valuation: Number(itemValuation),
      };
    });

    const filtered = options.lowStock
      ? enrichedProducts.filter((p) => p.stockStatus !== 'IN_STOCK')
      : enrichedProducts;

    return {
      products: filtered,
      metrics: {
        totalProducts: allProducts.length,
        totalValuation: Number(totalValuation),
        lowStockCount,
        outOfStockCount,
      },
    };
  }

  /**
   * Evaluate stock alert rules for a specific product.
   * Priority: Product-specific rule > Category rule > Default minStockLevel.
   */
  static async evaluateStockAlerts(tenantId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId },
      include: { productCategory: true },
    });
    if (!product) return null;

    // 1. Check Product-level rule
    const productRule = await prisma.stockAlertRule.findFirst({
      where: { tenantId, alertType: 'PRODUCT', productId, enabled: true },
    });

    // 2. Check Category-level rule
    let effectiveRule = productRule;
    if (!effectiveRule && product.categoryId) {
      effectiveRule = await prisma.stockAlertRule.findFirst({
        where: { tenantId, alertType: 'CATEGORY', categoryId: product.categoryId, enabled: true },
      });
    }

    const currentStock = Number(product.stockQuantity);
    const minThreshold = effectiveRule
      ? Number(effectiveRule.minStockQuantity)
      : Number(product.minStockLevel || 5);
    const criticalThreshold = minThreshold * 0.4;

    let alertLevel: 'OUT_OF_STOCK' | 'CRITICAL' | 'LOW' | null = null;
    let message = '';

    if (currentStock <= 0) {
      alertLevel = 'OUT_OF_STOCK';
      message = `${product.name} is completely out of stock (0 ${product.unit}). Reorder immediately.`;
    } else if (currentStock <= criticalThreshold) {
      alertLevel = 'CRITICAL';
      message = `Critical shortage: ${product.name} has only ${currentStock} ${product.unit} remaining (Critical trigger: ${criticalThreshold} ${product.unit}).`;
    } else if (currentStock <= minThreshold) {
      alertLevel = 'LOW';
      message = `Low stock warning: ${product.name} has ${currentStock} ${product.unit} remaining (Threshold: ${minThreshold} ${product.unit}).`;
    }

    if (alertLevel) {
      // Upsert or create active alert
      const existingAlert = await prisma.stockAlert.findFirst({
        where: { tenantId, productId, status: 'ACTIVE' },
      });

      let alertRecord;
      if (existingAlert) {
        alertRecord = await prisma.stockAlert.update({
          where: { id: existingAlert.id },
          data: {
            alertLevel,
            message,
            currentStock: new Prisma.Decimal(currentStock),
            threshold: new Prisma.Decimal(minThreshold),
            ruleId: effectiveRule?.id || null,
          },
        });
      } else {
        alertRecord = await prisma.stockAlert.create({
          data: {
            tenantId,
            productId,
            ruleId: effectiveRule?.id || null,
            alertLevel,
            message,
            currentStock: new Prisma.Decimal(currentStock),
            threshold: new Prisma.Decimal(minThreshold),
            unit: product.unit,
            status: 'ACTIVE',
          },
        });
      }

      realtimeHub.broadcast({
        type: 'ALERT_TRIGGERED',
        tenantId,
        data: {
          productId,
          productName: product.name,
          currentStock,
          threshold: minThreshold,
          alertLevel,
          message,
        },
        timestamp: new Date().toISOString(),
      });

      return alertRecord;
    } else {
      // Stock is healthy; resolve any active stock alerts
      await prisma.stockAlert.updateMany({
        where: { tenantId, productId, status: 'ACTIVE' },
        data: {
          status: 'RESOLVED',
        },
      });
      return null;
    }
  }

  /**
   * Execute atomic stock adjustment with before/after audit ledger
   */
  static async adjustStock(tenantId: string, input: StockAdjustmentInput) {
    const product = await prisma.product.findFirst({
      where: { id: input.productId, tenantId },
    });
    if (!product) throw new Error('Product not found in current studio');

    const beforeQty = product.stockQuantity;
    let qtyChange = new Prisma.Decimal(0);
    let afterQty = new Prisma.Decimal(0);

    if (input.newQuantity !== undefined && input.newQuantity !== null) {
      afterQty = new Prisma.Decimal(input.newQuantity);
      qtyChange = afterQty.sub(beforeQty);
    } else if (input.quantityChange !== undefined && input.quantityChange !== null) {
      qtyChange = new Prisma.Decimal(input.quantityChange);
      afterQty = beforeQty.add(qtyChange);
    } else {
      throw new Error('Either newQuantity or quantityChange must be provided');
    }

    if (afterQty.isNegative()) {
      throw new Error(`Adjustment would result in negative stock (${afterQty} ${product.unit}). Negative inventory is disallowed.`);
    }

    return prisma.$transaction(async (tx) => {
      // 1. Update Product stock
      const updatedProduct = await tx.product.update({
        where: { id: input.productId },
        data: {
          stockQuantity: afterQty,
        },
      });

      // 2. Map movement type
      let mType = 'STOCK_ADJUSTMENT';
      if (input.adjustmentType === 'DAMAGE') mType = 'DAMAGE';
      else if (input.adjustmentType === 'EXPIRY') mType = 'EXPIRY';
      else if (input.adjustmentType === 'RETURN') mType = 'CUSTOMER_RETURN';
      else if (input.adjustmentType === 'CORRECTION') mType = 'CORRECTION_REVERSAL';

      // 3. Record immutable ledger entry
      const movement = await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: input.productId,
          type: qtyChange.isPositive() ? 'STOCK_IN' : 'ADJUSTMENT',
          movementType: mType,
          quantity: qtyChange.abs(),
          beforeQuantity: beforeQty,
          afterQuantity: afterQty,
          unit: product.unit,
          costPerUnit: product.purchasePrice,
          userId: input.userId || null,
          batchId: input.batchId || null,
          notes: `[${input.adjustmentType}] ${input.notes || 'Manual stock adjustment'}`,
        },
      });

      // 4. Update batch if specified
      if (input.batchId) {
        await tx.productBatch.update({
          where: { id: input.batchId },
          data: {
            quantity: { increment: qtyChange },
          },
        });
      }

      return {
        product: updatedProduct,
        movement,
      };
    }).then(async (res) => {
      realtimeHub.broadcast({
        type: 'STOCK_UPDATED',
        tenantId,
        data: {
          productId: input.productId,
          productName: res.product.name,
          previousStock: Number(res.movement.beforeQuantity),
          newStock: Number(res.product.stockQuantity),
          changeQuantity: Number(res.movement.quantity),
          reason: input.adjustmentType,
        },
        timestamp: new Date().toISOString(),
      });
      // Evaluate alert rules asynchronously
      await InventoryService.evaluateStockAlerts(tenantId, input.productId).catch(() => null);
      return res;
    });
  }

  /**
   * Transaction-safe material consumption against active Job Card
   */
  static async consumeMaterial(tenantId: string, input: ConsumeMaterialInput) {
    const qty = new Prisma.Decimal(input.quantity);
    if (!qty.isPositive()) {
      throw new Error('Valid positive material quantity required');
    }

    const product = await prisma.product.findFirst({
      where: { id: input.productId, tenantId },
    });
    if (!product) throw new Error('Product not found in this studio');

    if (product.stockQuantity.lt(qty)) {
      throw new Error(
        `Insufficient warehouse stock! Available: ${product.stockQuantity} ${product.unit}, Requested: ${qty} ${product.unit}`
      );
    }

    const jobCard = await prisma.jobCard.findFirst({
      where: { id: input.jobCardId, tenantId },
      include: { vehicle: true },
    });
    if (!jobCard) throw new Error('Job Card not found');

    const beforeQty = product.stockQuantity;
    const afterQty = beforeQty.sub(qty);

    return prisma.$transaction(async (tx) => {
      // 1. Decrement stock
      const updatedProduct = await tx.product.update({
        where: { id: input.productId },
        data: {
          stockQuantity: afterQty,
        },
      });

      // 2. Decrement Batch if batchId provided
      if (input.batchId) {
        await tx.productBatch.update({
          where: { id: input.batchId },
          data: { quantity: { decrement: qty } },
        });
      }

      // 3. Record movement
      const movement = await tx.inventoryMovement.create({
        data: {
          tenantId,
          productId: input.productId,
          type: 'STOCK_OUT_JOB',
          movementType: 'SERVICE_CONSUMPTION',
          quantity: qty,
          beforeQuantity: beforeQty,
          afterQuantity: afterQty,
          unit: product.unit,
          jobCardId: input.jobCardId,
          costPerUnit: product.purchasePrice,
          userId: input.userId || null,
          batchId: input.batchId || null,
          notes: input.notes || `Consumed on Job Card ${jobCard.jobCardNumber} (${jobCard.vehicle?.model || 'Vehicle'}) by ${input.technicianName || 'Technician'}`,
        },
      });

      return {
        success: true,
        updatedProduct: {
          ...updatedProduct,
          stockQuantity: Number(updatedProduct.stockQuantity),
        },
        movement,
      };
    }).then(async (res) => {
      realtimeHub.broadcast({
        type: 'MATERIAL_CONSUMED',
        tenantId,
        data: {
          jobCardId: input.jobCardId,
          productId: input.productId,
          productName: res.updatedProduct.name,
          quantity: Number(input.quantity),
          technicianName: input.technicianName,
          remainingStock: res.updatedProduct.stockQuantity,
        },
        timestamp: new Date().toISOString(),
      });
      realtimeHub.broadcast({
        type: 'STOCK_UPDATED',
        tenantId,
        data: {
          productId: input.productId,
          productName: res.updatedProduct.name,
          previousStock: Number(res.movement.beforeQuantity),
          newStock: Number(res.updatedProduct.stockQuantity),
          changeQuantity: -Number(input.quantity),
          reason: 'SERVICE_CONSUMPTION',
        },
        timestamp: new Date().toISOString(),
      });
      await InventoryService.evaluateStockAlerts(tenantId, input.productId).catch(() => null);
      return res;
    });
  }

  /**
   * Create or update alert rule (product or category level)
   */
  static async upsertAlertRule(tenantId: string, input: UpsertAlertRuleInput) {
    if (input.alertType === 'CATEGORY' && !input.categoryId) {
      throw new Error('Category ID is required for category alert rule');
    }
    if (input.alertType === 'PRODUCT' && !input.productId) {
      throw new Error('Product ID is required for product alert rule');
    }

    const data: any = {
      tenantId,
      alertType: input.alertType,
      categoryId: input.categoryId || null,
      productId: input.productId || null,
      minStockQuantity: new Prisma.Decimal(input.minStockQuantity),
      unit: input.unit || 'Units',
      alertSeverity: input.alertSeverity || 'LOW',
      alertFrequency: input.alertFrequency || 'DAILY',
      reorderQuantity: input.reorderQuantity ? new Prisma.Decimal(input.reorderQuantity) : null,
      enabled: input.enabled !== undefined ? input.enabled : true,
    };

    let rule;
    if (input.id) {
      rule = await prisma.stockAlertRule.update({
        where: { id: input.id },
        data,
      });
    } else {
      rule = await prisma.stockAlertRule.create({ data });
    }

    // Re-evaluate affected products
    if (input.productId) {
      await InventoryService.evaluateStockAlerts(tenantId, input.productId).catch(() => null);
    } else if (input.categoryId) {
      const categoryProducts = await prisma.product.findMany({
        where: { tenantId, categoryId: input.categoryId },
        select: { id: true },
      });
      for (const p of categoryProducts) {
        await InventoryService.evaluateStockAlerts(tenantId, p.id).catch(() => null);
      }
    }

    return rule;
  }

  /**
   * List all alert rules
   */
  static async listAlertRules(tenantId: string) {
    return prisma.stockAlertRule.findMany({
      where: { tenantId },
      include: {
        category: true,
        product: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * List active or resolved stock alerts
   */
  static async listStockAlerts(tenantId: string, status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' = 'ACTIVE') {
    return prisma.stockAlert.findMany({
      where: { tenantId, status },
      include: {
        product: {
          include: {
            productCategory: true,
            productBrand: true,
          },
        },
        rule: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Acknowledge or resolve an alert
   */
  static async updateAlertStatus(tenantId: string, alertId: string, status: 'ACKNOWLEDGED' | 'RESOLVED', userId?: string) {
    return prisma.stockAlert.update({
      where: { id: alertId, tenantId },
      data: {
        status,
        acknowledgedAt: status === 'ACKNOWLEDGED' ? new Date() : undefined,
        acknowledgedBy: userId || undefined,
      },
    });
  }

  /**
   * Receive goods for PO with atomic stock and batch update
   */
  static async receivePurchaseOrder(tenantId: string, poId: string) {
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: poId, tenantId },
      include: { supplier: true },
    });
    if (!po) throw new Error('Purchase Order not found');
    if (po.status === 'RECEIVED') {
      throw new Error('Purchase order has already been marked as received');
    }

    let items: Array<{ productId: string; quantity: number; costPerUnit?: number; batchNumber?: string; expiryDate?: string }> = [];
    try {
      items = JSON.parse(po.itemsJson);
    } catch {
      items = [];
    }

    return prisma.$transaction(async (tx) => {
      for (const item of items) {
        if (item.productId && item.quantity > 0) {
          const qtyDecimal = new Prisma.Decimal(item.quantity);
          const currentProd = await tx.product.findUnique({ where: { id: item.productId } });
          const beforeQty = currentProd ? currentProd.stockQuantity : new Prisma.Decimal(0);
          const afterQty = beforeQty.add(qtyDecimal);

          // Update product stock
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockQuantity: afterQty,
            },
          });

          // Create batch if batchNumber provided
          let batchId: string | null = null;
          if (item.batchNumber) {
            const batch = await tx.productBatch.create({
              data: {
                tenantId,
                productId: item.productId,
                batchNumber: item.batchNumber,
                quantity: qtyDecimal,
                costPerUnit: item.costPerUnit ? new Prisma.Decimal(item.costPerUnit) : new Prisma.Decimal(0),
                expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
              },
            });
            batchId = batch.id;
          }

          // Record movement
          await tx.inventoryMovement.create({
            data: {
              tenantId,
              productId: item.productId,
              type: 'STOCK_IN',
              movementType: 'PURCHASE_RECEIVED',
              quantity: qtyDecimal,
              beforeQuantity: beforeQty,
              afterQuantity: afterQty,
              unit: currentProd?.unit || 'Units',
              costPerUnit: item.costPerUnit ? new Prisma.Decimal(item.costPerUnit) : new Prisma.Decimal(0),
              batchId,
              notes: `Goods received against PO ${po.poNumber} (${po.supplier.name})`,
            },
          });
        }
      }

      const updatedPo = await tx.purchaseOrder.update({
        where: { id: poId },
        data: {
          status: 'RECEIVED',
          deliveryDate: new Date(),
        },
      });

      return updatedPo;
    });
  }

  /**
   * Create new SKU product
   */
  static async createProduct(tenantId: string, input: CreateProductInput) {
    if (!input.sku || !input.name) {
      throw new Error('SKU and product name are required');
    }

    const existing = await prisma.product.findUnique({
      where: { tenantId_sku: { tenantId, sku: input.sku.trim().toUpperCase() } },
    });
    if (existing) {
      throw new Error(`Product with SKU ${input.sku} already exists in this studio workspace`);
    }

    const initialStock = new Prisma.Decimal(input.stockQuantity || 0);

    const product = await prisma.product.create({
      data: {
        tenantId,
        sku: input.sku.trim().toUpperCase(),
        name: input.name.trim(),
        category: input.category || 'General Chemicals',
        categoryId: input.categoryId || null,
        brand: input.brand ? input.brand.trim() : 'Generic',
        brandId: input.brandId || null,
        description: input.description || null,
        purchasePrice: new Prisma.Decimal(input.purchasePrice || 0),
        sellingPrice: new Prisma.Decimal(input.sellingPrice || 0),
        wholesalePrice: input.wholesalePrice ? new Prisma.Decimal(input.wholesalePrice) : null,
        minWholesaleQty: input.minWholesaleQty ? new Prisma.Decimal(input.minWholesaleQty) : null,
        maxDiscountPercent: input.maxDiscountPercent ? new Prisma.Decimal(input.maxDiscountPercent) : null,
        gstRate: new Prisma.Decimal(input.gstRate || 18.0),
        hsnCode: input.hsnCode || null,
        isGstInclusive: input.isGstInclusive || false,
        stockQuantity: initialStock,
        minStockLevel: new Prisma.Decimal(input.minStockLevel || 5.0),
        unit: input.unit || 'Bottle',
        location: input.location || null,
        barcode: input.barcode || null,
        ppfSeries: input.ppfSeries || null,
        ppfFilmType: input.ppfFilmType || null,
        ppfFinish: input.ppfFinish || null,
        ppfRollWidthMm: input.ppfRollWidthMm ? new Prisma.Decimal(input.ppfRollWidthMm) : null,
        ppfRollLengthM: input.ppfRollLengthM ? new Prisma.Decimal(input.ppfRollLengthM) : null,
        ppfThicknessMicrons: input.ppfThicknessMicrons ? new Prisma.Decimal(input.ppfThicknessMicrons) : null,
        ppfWarrantyYears: input.ppfWarrantyYears ? Number(input.ppfWarrantyYears) : null,
      },
    });

    // Record opening stock if stock > 0
    if (initialStock.isPositive()) {
      await prisma.inventoryMovement.create({
        data: {
          tenantId,
          productId: product.id,
          type: 'STOCK_IN',
          movementType: 'OPENING_STOCK',
          quantity: initialStock,
          beforeQuantity: new Prisma.Decimal(0),
          afterQuantity: initialStock,
          unit: product.unit,
          costPerUnit: product.purchasePrice,
          notes: 'Opening initial warehouse stock',
        },
      });
    }

    return product;
  }
}
