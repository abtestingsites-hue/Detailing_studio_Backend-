import { prisma } from '../prisma';
import { Prisma } from '@prisma/client';
import { realtimeHub } from './realtimeService';

export interface CreateProductDTO {
  sku: string;
  barcode?: string;
  name: string;
  category?: string;
  categoryId?: string;
  subcategoryId?: string;
  brand: string;
  brandId?: string;
  description?: string;
  supplierId?: string;
  purchasePrice: number | string;
  sellingPrice: number | string; // Retail
  retailPrice?: number | string;
  wholesalePrice?: number | string;
  minWholesaleQty?: number | string;
  maxDiscountPercent?: number | string;
  gstRate?: number | string;
  hsnCode?: string;
  isGstInclusive?: boolean;
  stockQuantity?: number | string;
  minStockLevel?: number | string;
  maxStockLevel?: number | string;
  reorderQuantity?: number | string;
  unit: string;
  location?: string;
  status?: string;
  imageUrl?: string;
  manufacturer?: string;
  warrantyInfo?: string;

  // Film-specific configurations (PPF)
  ppfSeries?: string;
  ppfFilmType?: string;
  ppfFinish?: string;
  ppfRollWidthMm?: number | string;
  ppfRollLengthM?: number | string;
  ppfThicknessMicrons?: number | string;
  ppfWarrantyYears?: number;
}

export interface ListProductsQuery {
  search?: string;
  category?: string;
  categoryId?: string;
  brand?: string;
  brandId?: string;
  status?: string;
  lowStock?: boolean;
  outOfStock?: boolean;
  isPpf?: boolean;
}

export class ProductService {
  private static seededTenants = new Set<string>();

  /**
   * Seed / Ensure initial categories & brands (UMI, Rodim, standard detailing categories)
   */
  static async ensureDefaultCategoriesAndBrands(tenantId: string) {
    if (this.seededTenants.has(tenantId)) return;
    // 1. Initial Brands: UMI, Rodim
    const defaultBrands = [
      { name: 'UMI', code: 'UMI', isPpfSpecialist: true, description: 'Premium TPU Paint Protection Film & Architectural Coatings' },
      { name: 'Rodim', code: 'RODIM', isPpfSpecialist: true, description: 'BASF Engineered Automotive Protective Films & Materials' },
      { name: 'Koch-Chemie', code: 'KCH', isPpfSpecialist: false, description: 'Professional Chemical Polishing & Decontamination' },
      { name: 'Gyeon', code: 'GYEON', isPpfSpecialist: false, description: 'High-Purity Quartz Ceramic Formulations' },
      { name: 'BigBoyz', code: 'BBD', isPpfSpecialist: false, description: 'Professional Studio Detailing Consumables & Shampoos' },
      { name: 'Rupes', code: 'RUPES', isPpfSpecialist: false, description: 'Precision Dual Action Polishers & Microfiber Buffing Pads' }
    ];

    for (const b of defaultBrands) {
      await prisma.productBrand.upsert({
        where: { tenantId_code: { tenantId, code: b.code } },
        update: {},
        create: {
          tenantId,
          name: b.name,
          code: b.code,
          isPpfSpecialist: b.isPpfSpecialist,
          description: b.description,
          status: 'ACTIVE'
        }
      });
    }

    // 2. Initial Categories with GST Rules (Cloth material: 5%, Others: 18%)
    const defaultCategories = [
      { name: 'PPF (Paint Protection Film)', code: 'PPF', hsnSac: '3919', defaultGstRate: 18.0 },
      { name: 'Microfibre Cloths', code: 'MICROFIBRE_CLOTHS', hsnSac: '6307', defaultGstRate: 5.0 }, // Cloth material: 5% initial GST
      { name: 'Applicator Pads', code: 'APPLICATOR_PADS', hsnSac: '6307', defaultGstRate: 5.0 },     // Cloth material: 5% initial GST
      { name: 'Ceramic Coatings', code: 'CERAMIC_COATINGS', hsnSac: '3405', defaultGstRate: 18.0 },
      { name: 'Washing & Enrichment Products', code: 'WASH_ENRICHMENT', hsnSac: '3402', defaultGstRate: 18.0 },
      { name: 'Polishing Compounds', code: 'POLISHING_COMPOUNDS', hsnSac: '3405', defaultGstRate: 18.0 },
      { name: 'Decontamination Products', code: 'DECONTAMINATION', hsnSac: '3402', defaultGstRate: 18.0 },
      { name: 'Wax & Ceramic Boosters', code: 'WAX_BOOSTERS', hsnSac: '3405', defaultGstRate: 18.0 },
      { name: 'Aerosol Products', code: 'AEROSOLS', hsnSac: '3403', defaultGstRate: 18.0 },
      { name: 'Polishing Pads', code: 'POLISHING_PADS', hsnSac: '6805', defaultGstRate: 18.0 },
      { name: 'Detailing Accessories', code: 'ACCESSORIES', hsnSac: '8424', defaultGstRate: 18.0 },
      { name: 'Masking Materials', code: 'MASKING', hsnSac: '4811', defaultGstRate: 18.0 },
      { name: 'Brushes', code: 'BRUSHES', hsnSac: '9603', defaultGstRate: 18.0 },
      { name: 'Machines & Tools', code: 'MACHINES_TOOLS', hsnSac: '8467', defaultGstRate: 18.0 },
      { name: 'Consumables', code: 'CONSUMABLES', hsnSac: '3402', defaultGstRate: 18.0 },
      { name: 'Other', code: 'OTHER', hsnSac: '3402', defaultGstRate: 18.0 },
    ];

    for (const c of defaultCategories) {
      await prisma.productCategory.upsert({
        where: { tenantId_code: { tenantId, code: c.code } },
        update: {},
        create: {
          tenantId,
          name: c.name,
          code: c.code,
          hsnSac: c.hsnSac,
          defaultGstRate: new Prisma.Decimal(c.defaultGstRate),
          status: 'ACTIVE'
        }
      });
    }
    this.seededTenants.add(tenantId);
  }

  /**
   * List all categories for a tenant
   */
  static async listCategories(tenantId: string) {
    await this.ensureDefaultCategoriesAndBrands(tenantId);
    return prisma.productCategory.findMany({
      where: { tenantId, status: 'ACTIVE' },
      include: {
        _count: { select: { products: true } }
      },
      orderBy: { name: 'asc' }
    });
  }

  /**
   * Create or update category
   */
  static async upsertCategory(tenantId: string, data: { id?: string; name: string; code: string; hsnSac?: string; defaultGstRate?: number; description?: string }) {
    if (data.id) {
      return prisma.productCategory.update({
        where: { id: data.id },
        data: {
          name: data.name.trim(),
          hsnSac: data.hsnSac || '3402',
          defaultGstRate: new Prisma.Decimal(data.defaultGstRate ?? 18.0),
          description: data.description || null
        }
      });
    }

    const code = data.code.trim().toUpperCase().replace(/\s+/g, '_');
    return prisma.productCategory.create({
      data: {
        tenantId,
        name: data.name.trim(),
        code,
        hsnSac: data.hsnSac || '3402',
        defaultGstRate: new Prisma.Decimal(data.defaultGstRate ?? 18.0),
        description: data.description || null,
        status: 'ACTIVE'
      }
    });
  }

  /**
   * List all brands for a tenant
   */
  static async listBrands(tenantId: string) {
    await this.ensureDefaultCategoriesAndBrands(tenantId);
    return prisma.productBrand.findMany({
      where: { tenantId, status: 'ACTIVE' },
      include: {
        _count: { select: { products: true } }
      },
      orderBy: { name: 'asc' }
    });
  }

  /**
   * Create or update brand
   */
  static async upsertBrand(tenantId: string, data: { id?: string; name: string; code: string; isPpfSpecialist?: boolean; description?: string; logoUrl?: string }) {
    if (data.id) {
      return prisma.productBrand.update({
        where: { id: data.id },
        data: {
          name: data.name.trim(),
          isPpfSpecialist: Boolean(data.isPpfSpecialist),
          description: data.description || null,
          logoUrl: data.logoUrl || null
        }
      });
    }

    const code = data.code.trim().toUpperCase().replace(/\s+/g, '_');
    return prisma.productBrand.create({
      data: {
        tenantId,
        name: data.name.trim(),
        code,
        isPpfSpecialist: Boolean(data.isPpfSpecialist),
        description: data.description || null,
        logoUrl: data.logoUrl || null,
        status: 'ACTIVE'
      }
    });
  }

  /**
   * List products with rich filtering, pricing, and stock metrics
   */
  static async listProducts(tenantId: string, query: ListProductsQuery = {}) {
    await this.ensureDefaultCategoriesAndBrands(tenantId);

    const where: Prisma.ProductWhereInput = { tenantId };

    if (query.status) {
      where.status = query.status;
    } else {
      where.status = { not: 'DISCONTINUED' };
    }

    if (query.category) {
      where.category = query.category;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.brand) {
      where.brand = query.brand;
    }
    if (query.brandId) {
      where.brandId = query.brandId;
    }
    if (query.isPpf) {
      where.OR = [
        { category: { contains: 'PPF', mode: 'insensitive' } },
        { ppfSeries: { not: null } }
      ];
    }

    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { sku: { contains: s, mode: 'insensitive' } },
        { barcode: { contains: s, mode: 'insensitive' } },
        { brand: { contains: s, mode: 'insensitive' } },
        { category: { contains: s, mode: 'insensitive' } }
      ];
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        productCategory: true,
        productBrand: true,
        supplier: true,
        batches: {
          where: { status: 'ACTIVE' },
          orderBy: { expiryDate: 'asc' }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    // Calculate aggregated metrics
    let totalStockValuation = new Prisma.Decimal(0);
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalProducts = products.length;

    const formatted = products.map((p) => {
      const stock = Number(p.stockQuantity);
      const minStock = Number(p.minStockLevel);
      const isLow = stock <= minStock && stock > 0;
      const isOut = stock <= 0;

      if (isLow) lowStockCount++;
      if (isOut) outOfStockCount++;

      const val = p.stockQuantity.mul(p.purchasePrice);
      totalStockValuation = totalStockValuation.add(val);

      const effectiveRetail = p.retailPrice ? Number(p.retailPrice) : Number(p.sellingPrice);
      const effectiveWholesale = p.wholesalePrice ? Number(p.wholesalePrice) : effectiveRetail * 0.85;

      return {
        ...p,
        stockQuantity: Number(p.stockQuantity),
        reservedStock: Number(p.reservedStock),
        availableStock: Math.max(0, stock - Number(p.reservedStock)),
        minStockLevel: minStock,
        purchasePrice: Number(p.purchasePrice),
        sellingPrice: Number(p.sellingPrice),
        retailPrice: effectiveRetail,
        wholesalePrice: effectiveWholesale,
        gstRate: Number(p.gstRate),
        isLowStock: isLow,
        isOutOfStock: isOut
      };
    });

    let filtered = formatted;
    if (query.lowStock) {
      filtered = filtered.filter((p) => p.isLowStock);
    }
    if (query.outOfStock) {
      filtered = filtered.filter((p) => p.isOutOfStock);
    }

    return {
      products: filtered,
      metrics: {
        totalProducts,
        totalStockValuation: Number(totalStockValuation),
        lowStockCount,
        outOfStockCount
      }
    };
  }

  /**
   * Get single product with full batches and history
   */
  static async getProductById(tenantId: string, id: string) {
    const product = await prisma.product.findFirst({
      where: { id, tenantId },
      include: {
        productCategory: true,
        productBrand: true,
        supplier: true,
        batches: { orderBy: { expiryDate: 'asc' } },
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });

    if (!product) throw new Error('Product not found in this studio workspace');
    return product;
  }

  /**
   * Create new product
   */
  static async createProduct(tenantId: string, input: CreateProductDTO) {
    if (!input.sku || !input.name || !input.brand) {
      throw new Error('SKU, Product Name, and Brand are mandatory fields.');
    }

    const cleanSku = input.sku.trim().toUpperCase();
    const existing = await prisma.product.findUnique({
      where: { tenantId_sku: { tenantId, sku: cleanSku } }
    });
    if (existing) {
      throw new Error(`A product with SKU "${cleanSku}" already exists in your studio catalogue.`);
    }

    // Determine category and GST defaults
    let categoryName = input.category || 'General';
    let gstDecimal = new Prisma.Decimal(input.gstRate ?? 18.0);
    let hsn = input.hsnCode || '3402';

    if (input.categoryId) {
      const cat = await prisma.productCategory.findUnique({ where: { id: input.categoryId } });
      if (cat) {
        categoryName = cat.name;
        if (!input.gstRate) gstDecimal = cat.defaultGstRate;
        if (!input.hsnCode && cat.hsnSac) hsn = cat.hsnSac;
      }
    } else {
      // Cloth material check: default to 5% if cloth category
      if (/cloth|microfibre|towel|rag/i.test(categoryName) || /cloth/i.test(input.name)) {
        gstDecimal = new Prisma.Decimal(5.0);
      }
    }

    const purchasePriceDec = new Prisma.Decimal(input.purchasePrice || 0);
    const retailPriceDec = new Prisma.Decimal(input.retailPrice || input.sellingPrice || 0);
    const wholesalePriceDec = input.wholesalePrice ? new Prisma.Decimal(input.wholesalePrice) : retailPriceDec.mul(0.85);
    const stockQtyDec = new Prisma.Decimal(input.stockQuantity || 0);

    return prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          tenantId,
          sku: cleanSku,
          barcode: input.barcode?.trim() || null,
          name: input.name.trim(),
          category: categoryName,
          categoryId: input.categoryId || null,
          subcategoryId: input.subcategoryId || null,
          brand: input.brand.trim(),
          brandId: input.brandId || null,
          description: input.description || null,
          supplierId: input.supplierId || null,
          purchasePrice: purchasePriceDec,
          sellingPrice: retailPriceDec,
          retailPrice: retailPriceDec,
          wholesalePrice: wholesalePriceDec,
          minWholesaleQty: input.minWholesaleQty ? new Prisma.Decimal(input.minWholesaleQty) : new Prisma.Decimal(1),
          maxDiscountPercent: input.maxDiscountPercent ? new Prisma.Decimal(input.maxDiscountPercent) : new Prisma.Decimal(0),
          gstRate: gstDecimal,
          hsnCode: hsn,
          isGstInclusive: Boolean(input.isGstInclusive),
          stockQuantity: stockQtyDec,
          minStockLevel: new Prisma.Decimal(input.minStockLevel ?? 5.0),
          maxStockLevel: input.maxStockLevel ? new Prisma.Decimal(input.maxStockLevel) : null,
          reorderQuantity: input.reorderQuantity ? new Prisma.Decimal(input.reorderQuantity) : new Prisma.Decimal(5.0),
          unit: input.unit || 'Nos',
          location: input.location || null,
          status: input.status || 'ACTIVE',
          imageUrl: input.imageUrl || null,
          manufacturer: input.manufacturer || null,
          warrantyInfo: input.warrantyInfo || null,

          ppfSeries: input.ppfSeries || null,
          ppfFilmType: input.ppfFilmType || null,
          ppfFinish: input.ppfFinish || null,
          ppfRollWidthMm: input.ppfRollWidthMm ? new Prisma.Decimal(input.ppfRollWidthMm) : null,
          ppfRollLengthM: input.ppfRollLengthM ? new Prisma.Decimal(input.ppfRollLengthM) : null,
          ppfThicknessMicrons: input.ppfThicknessMicrons ? new Prisma.Decimal(input.ppfThicknessMicrons) : null,
          ppfWarrantyYears: input.ppfWarrantyYears || null
        }
      });

      // If initial stock was provided, create Opening Stock ledger entry
      if (stockQtyDec.isPositive()) {
        await tx.inventoryMovement.create({
          data: {
            tenantId,
            productId: product.id,
            type: 'STOCK_IN',
            movementType: 'OPENING_STOCK',
            quantity: stockQtyDec,
            beforeQuantity: new Prisma.Decimal(0),
            afterQuantity: stockQtyDec,
            unit: product.unit,
            costPerUnit: purchasePriceDec,
            notes: 'Initial catalogue opening stock balance'
          }
        });
      }

      realtimeHub.broadcast({
        type: 'STOCK_UPDATED',
        tenantId,
        data: { productId: product.id, productName: product.name, changeQuantity: Number(product.stockQuantity), reason: 'Product Created' },
        timestamp: new Date().toISOString()
      });

      return product;
    });
  }

  /**
   * Update existing product
   */
  static async updateProduct(tenantId: string, id: string, input: Partial<CreateProductDTO>) {
    const existing = await prisma.product.findFirst({ where: { id, tenantId } });
    if (!existing) throw new Error('Product not found in this studio workspace');

    const data: any = {};

    if (input.name) data.name = input.name.trim();
    if (input.barcode !== undefined) data.barcode = input.barcode ? input.barcode.trim() : null;
    if (input.category) data.category = input.category.trim();
    if (input.categoryId !== undefined) data.categoryId = input.categoryId;
    if (input.brand) data.brand = input.brand.trim();
    if (input.brandId !== undefined) data.brandId = input.brandId;
    if (input.description !== undefined) data.description = input.description;
    if (input.purchasePrice !== undefined) data.purchasePrice = new Prisma.Decimal(input.purchasePrice);
    if (input.sellingPrice !== undefined || input.retailPrice !== undefined) {
      const rp = new Prisma.Decimal(input.retailPrice || input.sellingPrice || 0);
      data.sellingPrice = rp;
      data.retailPrice = rp;
    }
    if (input.wholesalePrice !== undefined) data.wholesalePrice = new Prisma.Decimal(input.wholesalePrice);
    if (input.minWholesaleQty !== undefined) data.minWholesaleQty = new Prisma.Decimal(input.minWholesaleQty);
    if (input.maxDiscountPercent !== undefined) data.maxDiscountPercent = new Prisma.Decimal(input.maxDiscountPercent);
    if (input.gstRate !== undefined) data.gstRate = new Prisma.Decimal(input.gstRate);
    if (input.hsnCode !== undefined) data.hsnCode = input.hsnCode;
    if (input.isGstInclusive !== undefined) data.isGstInclusive = Boolean(input.isGstInclusive);
    if (input.minStockLevel !== undefined) data.minStockLevel = new Prisma.Decimal(input.minStockLevel);
    if (input.maxStockLevel !== undefined) data.maxStockLevel = input.maxStockLevel ? new Prisma.Decimal(input.maxStockLevel) : null;
    if (input.reorderQuantity !== undefined) data.reorderQuantity = input.reorderQuantity ? new Prisma.Decimal(input.reorderQuantity) : null;
    if (input.unit) data.unit = input.unit;
    if (input.location !== undefined) data.location = input.location;
    if (input.status) data.status = input.status;
    if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl;

    if (input.ppfSeries !== undefined) data.ppfSeries = input.ppfSeries;
    if (input.ppfFilmType !== undefined) data.ppfFilmType = input.ppfFilmType;
    if (input.ppfFinish !== undefined) data.ppfFinish = input.ppfFinish;
    if (input.ppfRollWidthMm !== undefined) data.ppfRollWidthMm = input.ppfRollWidthMm ? new Prisma.Decimal(input.ppfRollWidthMm) : null;
    if (input.ppfRollLengthM !== undefined) data.ppfRollLengthM = input.ppfRollLengthM ? new Prisma.Decimal(input.ppfRollLengthM) : null;
    if (input.ppfThicknessMicrons !== undefined) data.ppfThicknessMicrons = input.ppfThicknessMicrons ? new Prisma.Decimal(input.ppfThicknessMicrons) : null;
    if (input.ppfWarrantyYears !== undefined) data.ppfWarrantyYears = input.ppfWarrantyYears;

    const updated = await prisma.product.update({
      where: { id },
      data
    });

    realtimeHub.broadcast({
      type: 'STOCK_UPDATED',
      tenantId,
      data: { productId: updated.id, productName: updated.name, changeQuantity: 0, reason: 'Product Updated' },
      timestamp: new Date().toISOString()
    });

    return updated;
  }

  /**
   * Import batch catalogue records (e.g. from BigBoyz catalogue)
   */
  static async importCatalogue(tenantId: string, items: CreateProductDTO[]) {
    await this.ensureDefaultCategoriesAndBrands(tenantId);

    const results = {
      imported: 0,
      skipped: 0,
      errors: [] as string[]
    };

    for (const item of items) {
      try {
        const cleanSku = item.sku.trim().toUpperCase();
        const existing = await prisma.product.findUnique({
          where: { tenantId_sku: { tenantId, sku: cleanSku } }
        });
        if (existing) {
          results.skipped++;
          continue;
        }

        await this.createProduct(tenantId, item);
        results.imported++;
      } catch (err: any) {
        results.errors.push(`${item.name || item.sku}: ${err.message}`);
      }
    }

    return results;
  }
}
