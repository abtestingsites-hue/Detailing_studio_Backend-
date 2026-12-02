import { Prisma } from '@prisma/client';

export type VehicleCategory =
  | 'HATCHBACK'
  | 'SEDAN'
  | 'COMPACT_SUV'
  | 'MIDSIZE_SUV'
  | 'FULLSIZE_SUV'
  | 'LUXURY_CAR'
  | 'SCOOTER'
  | 'COMMUTER_BIKE'
  | 'PREMIUM_BIKE'
  | 'SUPERBIKE';

export type PaintCondition = 'MINT' | 'GOOD' | 'SWIRLED' | 'SEVERELY_SCRATCHED';

export type PpfCoverage = 'PARTIAL' | 'FULL_FRONT' | 'FULL_BODY' | 'CUSTOM';

export interface PricingCalculationInput {
  basePrice: number | string | Prisma.Decimal;
  labourCost?: number | string | Prisma.Decimal;
  vehicleCategory?: VehicleCategory | string;
  paintCondition?: PaintCondition | string;
  brandMultiplier?: number;
  coverage?: PpfCoverage | string;
  discountType?: 'FIXED' | 'PERCENTAGE';
  discountValue?: number;
  gstRate?: number;
  pricingTiers?: Record<string, { basePrice?: number; labourCost?: number }> | null;
}

export interface PricingBreakdown {
  productCost: number;
  labourCost: number;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  grandTotal: number;
  vehicleMultiplier: number;
  conditionAdjustment: number;
}

export class PricingEngine {
  /**
   * Default category multipliers relative to standard Sedan (1.00) or Premium Bike (0.85)
   */
  static readonly CATEGORY_MULTIPLIERS: Record<string, number> = {
    HATCHBACK: 0.9,
    SEDAN: 1.0,
    COMPACT_SUV: 1.1,
    MIDSIZE_SUV: 1.25,
    FULLSIZE_SUV: 1.4,
    LUXURY_CAR: 1.65,
    SCOOTER: 0.45,
    COMMUTER_BIKE: 0.6,
    PREMIUM_BIKE: 0.85,
    SUPERBIKE: 1.15,
  };

  /**
   * Paint condition prep labor multipliers
   */
  static readonly CONDITION_ADJUSTMENTS: Record<string, number> = {
    MINT: 1.0,
    GOOD: 1.05,
    SWIRLED: 1.2,
    SEVERELY_SCRATCHED: 1.35,
  };

  /**
   * Coverage adjustments for PPF / Wraps
   */
  static readonly COVERAGE_MULTIPLIERS: Record<string, number> = {
    PARTIAL: 0.35,
    FULL_FRONT: 0.55,
    FULL_BODY: 1.0,
    CUSTOM: 0.75,
  };

  /**
   * Calculate precise financial breakdown using Decimal precision
   */
  static calculate(input: PricingCalculationInput): PricingBreakdown {
    // 1. Initial base prices
    let base = new Prisma.Decimal(input.basePrice || 0);
    let labour = new Prisma.Decimal(input.labourCost || 0);

    // 2. Check for explicit vehicle tier override in pricingTiers JSON
    const vCat = (input.vehicleCategory || 'SEDAN').toUpperCase();
    if (input.pricingTiers && input.pricingTiers[vCat]) {
      const tier = input.pricingTiers[vCat];
      if (tier.basePrice !== undefined) base = new Prisma.Decimal(tier.basePrice);
      if (tier.labourCost !== undefined) labour = new Prisma.Decimal(tier.labourCost);
    } else {
      // Apply vehicle category multiplier
      const vMult = this.CATEGORY_MULTIPLIERS[vCat] ?? 1.0;
      base = base.mul(new Prisma.Decimal(vMult));
      labour = labour.mul(new Prisma.Decimal(vMult));
    }

    // 3. Paint condition prep adjustment (affects labour)
    const pCond = (input.paintCondition || 'GOOD').toUpperCase();
    const condAdj = this.CONDITION_ADJUSTMENTS[pCond] ?? 1.0;
    labour = labour.mul(new Prisma.Decimal(condAdj));

    // 4. Coverage adjustment if applicable
    if (input.coverage) {
      const cov = (input.coverage).toUpperCase();
      const covMult = this.COVERAGE_MULTIPLIERS[cov] ?? 1.0;
      base = base.mul(new Prisma.Decimal(covMult));
      labour = labour.mul(new Prisma.Decimal(covMult));
    }

    // 5. Brand premium multiplier if provided
    if (input.brandMultiplier && input.brandMultiplier > 0) {
      base = base.mul(new Prisma.Decimal(input.brandMultiplier));
    }

    // Round intermediate product and labour
    const productCost = base.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const labourCost = labour.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const subtotal = productCost.add(labourCost);

    // 6. Discount calculation
    let discountAmount = new Prisma.Decimal(0);
    if (input.discountValue && input.discountValue > 0) {
      if (input.discountType === 'PERCENTAGE') {
        const pct = new Prisma.Decimal(input.discountValue).div(100);
        discountAmount = subtotal.mul(pct).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      } else {
        discountAmount = new Prisma.Decimal(input.discountValue);
      }
    }
    // Prevent negative taxable amount
    const taxableAmount = Prisma.Decimal.max(0, subtotal.sub(discountAmount));

    // 7. Configurable GST (default 18%)
    const gstRate = input.gstRate !== undefined ? Number(input.gstRate) : 18.0;
    const gstDecimal = new Prisma.Decimal(gstRate).div(100);
    const gstAmount = taxableAmount.mul(gstDecimal).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    // 8. Grand Total
    const grandTotal = taxableAmount.add(gstAmount);

    return {
      productCost: productCost.toNumber(),
      labourCost: labourCost.toNumber(),
      subtotal: subtotal.toNumber(),
      discountAmount: discountAmount.toNumber(),
      taxableAmount: taxableAmount.toNumber(),
      gstRate,
      gstAmount: gstAmount.toNumber(),
      grandTotal: grandTotal.toNumber(),
      vehicleMultiplier: this.CATEGORY_MULTIPLIERS[vCat] ?? 1.0,
      conditionAdjustment: condAdj,
    };
  }

  /**
   * Alias for calculate that aliases productCost -> basePrice and grandTotal -> totalAmount
   */
  static calculateServicePrice(input: PricingCalculationInput) {
    const res = this.calculate(input);
    return {
      ...res,
      basePrice: res.productCost,
      totalAmount: res.grandTotal,
    };
  }

  /**
   * Format currency cleanly in Indian Rupee format
   */
  static formatINR(amount: number | string | Prisma.Decimal): string {
    const num = typeof amount === 'number' ? amount : Number(amount);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(num);
  }
}
