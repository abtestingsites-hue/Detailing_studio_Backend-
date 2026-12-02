import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';

export class InventoryAnalyticsService {
  /**
   * Expiry Risk Analysis (30, 60, 90 Days & FEFO Batches)
   */
  static async getExpiryIntelligence(tenantId: string) {
    const now = new Date();
    const d30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const d60 = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const d90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    const activeBatches = await prisma.productBatch.findMany({
      where: {
        tenantId,
        quantity: { gt: 0 },
        expiryDate: { not: null },
      },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            name: true,
            category: true,
            brand: true,
            unit: true,
          },
        },
      },
      orderBy: { expiryDate: 'asc' }, // FEFO Priority
    });

    const critical30: any[] = [];
    const moderate60: any[] = [];
    const watchlist90: any[] = [];
    const expired: any[] = [];

    let totalTiedUpExpiring = 0;

    for (const b of activeBatches) {
      if (!b.expiryDate) continue;
      const expiry = new Date(b.expiryDate);
      const val = Number(b.quantity) * Number(b.costPerUnit);
      const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

      const item = {
        batchId: b.id,
        batchNumber: b.batchNumber,
        product: b.product,
        quantity: Number(b.quantity),
        unit: b.product.unit,
        costPerUnit: Number(b.costPerUnit),
        valuation: val,
        expiryDate: b.expiryDate,
        daysLeft,
      };

      if (daysLeft < 0) {
        expired.push(item);
        totalTiedUpExpiring += val;
      } else if (daysLeft <= 30) {
        critical30.push(item);
        totalTiedUpExpiring += val;
      } else if (daysLeft <= 60) {
        moderate60.push(item);
      } else if (daysLeft <= 90) {
        watchlist90.push(item);
      }
    }

    return {
      summary: {
        expiredCount: expired.length,
        critical30Count: critical30.length,
        moderate60Count: moderate60.length,
        watchlist90Count: watchlist90.length,
        totalTiedUpExpiring,
      },
      expired,
      critical30,
      moderate60,
      watchlist90,
      fefoPriorityQueue: [...critical30, ...moderate60, ...watchlist90],
    };
  }

  /**
   * Dead Stock Intelligence (30, 60, 90, 120+ days without sales/consumption)
   */
  static async getDeadStockIntelligence(tenantId: string) {
    const products = await prisma.product.findMany({
      where: {
        tenantId,
        stockQuantity: { gt: 0 },
      },
      include: {
        movements: {
          where: {
            type: { in: ['STOCK_OUT_JOB', 'PRODUCT_SALE'] },
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    const now = new Date();
    const dead30: any[] = [];
    const dead60: any[] = [];
    const dead90: any[] = [];
    const dead120Plus: any[] = [];

    let totalDeadValuation = 0;

    for (const p of products) {
      const lastMovement = p.movements[0];
      const lastMovementDate = lastMovement ? new Date(lastMovement.createdAt) : new Date(p.createdAt);
      const daysInactive = Math.floor((now.getTime() - lastMovementDate.getTime()) / (24 * 60 * 60 * 1000));
      const valuation = Number(p.stockQuantity) * Number(p.purchasePrice);

      let actionSuggestion = 'Normal rotation';
      if (daysInactive >= 120) {
        actionSuggestion = 'Clearance Sale / Supplier Return / Package Discount';
      } else if (daysInactive >= 90) {
        actionSuggestion = 'Wholesale Promotion / Detailing Add-on Incentive';
      } else if (daysInactive >= 60) {
        actionSuggestion = 'Promote in POS Walk-in Counter / Cross-sell';
      } else if (daysInactive >= 30) {
        actionSuggestion = 'Monitor consumption rate';
      }

      const item = {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        brand: p.brand,
        unit: p.unit,
        stockQuantity: Number(p.stockQuantity),
        purchasePrice: Number(p.purchasePrice),
        valuation,
        lastActivityDate: lastMovementDate,
        daysInactive,
        suggestedAction: actionSuggestion,
      };

      if (daysInactive >= 120) {
        dead120Plus.push(item);
        totalDeadValuation += valuation;
      } else if (daysInactive >= 90) {
        dead90.push(item);
        totalDeadValuation += valuation;
      } else if (daysInactive >= 60) {
        dead60.push(item);
        totalDeadValuation += valuation;
      } else if (daysInactive >= 30) {
        dead30.push(item);
      }
    }

    return {
      summary: {
        totalDeadProducts: dead60.length + dead90.length + dead120Plus.length,
        totalTiedUpCapital: totalDeadValuation,
        dead30Count: dead30.length,
        dead60Count: dead60.length,
        dead90Count: dead90.length,
        dead120PlusCount: dead120Plus.length,
      },
      dead120Plus,
      dead90,
      dead60,
      dead30,
    };
  }

  /**
   * Automated Reorder Recommendations based on 30-Day Velocity
   */
  static async getReorderRecommendations(tenantId: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const movements = await prisma.inventoryMovement.findMany({
      where: {
        tenantId,
        createdAt: { gte: thirtyDaysAgo },
        type: { in: ['STOCK_OUT_JOB', 'PRODUCT_SALE'] },
      },
    });

    const consumptionMap = new Map<string, number>();
    for (const m of movements) {
      const current = consumptionMap.get(m.productId) || 0;
      consumptionMap.set(m.productId, current + Number(m.quantity));
    }

    const allProducts = await prisma.product.findMany({
      where: { tenantId },
      include: {
        supplier: true,
        productCategory: true,
        alertRules: true,
      },
    });

    const recommendations: any[] = [];

    for (const p of allProducts) {
      const totalConsumed30d = consumptionMap.get(p.id) || 0;
      const dailyVelocity = totalConsumed30d / 30;
      const currentStock = Number(p.stockQuantity);
      const minLevel = Number(p.minStockLevel || 5);

      const daysRemaining = dailyVelocity > 0
        ? Math.floor(currentStock / dailyVelocity)
        : currentStock > 0 ? 999 : 0;

      const shouldReorder = currentStock <= minLevel || daysRemaining <= 7;

      if (shouldReorder) {
        const leadTimeDays = 5;
        const safetyStock = minLevel;
        const recommendedQty = Math.max(
          Number(p.reorderQuantity || 10),
          Math.ceil(dailyVelocity * (leadTimeDays + 15) + safetyStock - currentStock)
        );

        recommendations.push({
          productId: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          brand: p.brand,
          unit: p.unit,
          currentStock,
          minStockLevel: minLevel,
          dailyVelocity: Number(dailyVelocity.toFixed(2)),
          totalConsumed30d,
          daysRemaining,
          recommendedReorderQty: recommendedQty,
          estimatedReorderCost: recommendedQty * Number(p.purchasePrice),
          supplier: p.supplier ? { id: p.supplier.id, name: p.supplier.name } : null,
          urgency: daysRemaining <= 3 || currentStock <= 0 ? 'CRITICAL' : 'HIGH',
        });
      }
    }

    return {
      count: recommendations.length,
      recommendations: recommendations.sort((a, b) => a.daysRemaining - b.daysRemaining),
    };
  }
}
