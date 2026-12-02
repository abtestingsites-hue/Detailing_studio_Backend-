import { PrismaClient, Prisma } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

const CATEGORIES_CONFIG = [
  { name: 'Washing & Enrichment Products', code: 'WASH_ENRICHMENT', hsnSac: '3402', defaultGstRate: 18.0 },
  { name: 'Aerosol Products', code: 'AEROSOLS', hsnSac: '3402', defaultGstRate: 18.0 },
  { name: 'Brushes', code: 'BRUSHES', hsnSac: '9603', defaultGstRate: 18.0 },
  { name: 'Ceramic Coatings', code: 'CERAMIC_COATINGS', hsnSac: '3405', defaultGstRate: 18.0 },
  { name: 'PPF (Paint Protection Film)', code: 'PPF', hsnSac: '3919', defaultGstRate: 18.0 },
  { name: 'Decontamination Products', code: 'DECONTAMINATION', hsnSac: '3402', defaultGstRate: 18.0 },
  { name: 'Polishing Compounds', code: 'POLISHING_COMPOUNDS', hsnSac: '3405', defaultGstRate: 18.0 },
  { name: 'Detailing Accessories', code: 'ACCESSORIES', hsnSac: '8424', defaultGstRate: 18.0 },
  { name: 'Wax & Ceramic Boosters', code: 'WAX_BOOSTERS', hsnSac: '3405', defaultGstRate: 18.0 },
  { name: 'Polishing Pads', code: 'POLISHING_PADS', hsnSac: '6805', defaultGstRate: 18.0 },
  { name: 'Applicator Pads', code: 'APPLICATOR_PADS', hsnSac: '6307', defaultGstRate: 5.0 },
  { name: 'Microfibre Cloths', code: 'MICROFIBRE_CLOTHS', hsnSac: '6307', defaultGstRate: 5.0 },
  { name: 'Masking Materials', code: 'MASKING', hsnSac: '4811', defaultGstRate: 18.0 },
  { name: 'Machines & Tools', code: 'MACHINES_TOOLS', hsnSac: '8467', defaultGstRate: 18.0 },
];

const BRANDS_CONFIG = [
  { name: 'BigBoyz', code: 'BIGBOYZ', isPpfSpecialist: false },
  { name: 'Rodim', code: 'RODIM', isPpfSpecialist: true },
  { name: 'Rupes', code: 'RUPES', isPpfSpecialist: false },
  { name: 'UMI', code: 'UMI', isPpfSpecialist: true },
  { name: 'Soft99', code: 'SOFT99', isPpfSpecialist: false },
  { name: 'Studio Pro', code: 'STUDIO_PRO', isPpfSpecialist: false },
];

async function main() {
  console.log('--- STARTING 108 PRODUCTS SEEDING ---');

  const tenant = await prisma.tenant.findFirst();
  if (!tenant) {
    throw new Error('No tenant found in database! Please ensure tenant is initialized.');
  }
  const tenantId = tenant.id;
  console.log(`Using Tenant: ${tenant.name} (${tenantId})`);

  // 1. Ensure Categories
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES_CONFIG) {
    const existing = await prisma.productCategory.findFirst({
      where: { tenantId, name: cat.name },
    });
    if (existing) {
      categoryMap.set(cat.name, existing.id);
    } else {
      const created = await prisma.productCategory.create({
        data: {
          tenantId,
          name: cat.name,
          code: cat.code,
          hsnSac: cat.hsnSac,
          defaultGstRate: new Prisma.Decimal(cat.defaultGstRate),
          status: 'ACTIVE',
        },
      });
      categoryMap.set(cat.name, created.id);
      console.log(`Created Category: ${cat.name}`);
    }
  }

  // 2. Ensure Brands
  const brandMap = new Map<string, string>();
  for (const br of BRANDS_CONFIG) {
    const existing = await prisma.productBrand.findFirst({
      where: { tenantId, name: br.name },
    });
    if (existing) {
      brandMap.set(br.name, existing.id);
    } else {
      const created = await prisma.productBrand.create({
        data: {
          tenantId,
          name: br.name,
          code: br.code,
          isPpfSpecialist: br.isPpfSpecialist,
          status: 'ACTIVE',
        },
      });
      brandMap.set(br.name, created.id);
      console.log(`Created Brand: ${br.name}`);
    }
  }

  // 3. Read 108 Products from JSON
  const catalogPath = path.join(__dirname, 'products_108_catalog.json');
  const catalogRaw = fs.readFileSync(catalogPath, 'utf-8');
  const products: any[] = jsonParseSafe(catalogRaw);

  console.log(`Loaded ${products.length} products from catalog JSON.`);

  let createdCount = 0;
  let updatedCount = 0;

  for (const p of products) {
    const categoryId = categoryMap.get(p.category) || undefined;
    const brandId = brandMap.get(p.brand) || undefined;
    const imagePath = `/products/${p.clean_name}`;

    const existing = await prisma.product.findFirst({
      where: { tenantId, sku: p.sku },
    });

    const productPayload = {
      tenantId,
      sku: p.sku,
      barcode: p.sku.replace(/-/g, ''),
      name: p.name,
      category: p.category,
      categoryId,
      brand: p.brand,
      brandId,
      description: `${p.name} - Professional detailing specification.`,
      purchasePrice: new Prisma.Decimal(p.purchasePrice),
      sellingPrice: new Prisma.Decimal(p.sellingPrice),
      retailPrice: new Prisma.Decimal(p.sellingPrice),
      wholesalePrice: new Prisma.Decimal(p.wholesalePrice),
      minWholesaleQty: new Prisma.Decimal(p.category.includes('PPF') ? 1 : 3),
      gstRate: new Prisma.Decimal(p.gstRate),
      hsnCode: p.hsnCode,
      isGstInclusive: false,
      stockQuantity: new Prisma.Decimal(p.stockQuantity),
      minStockLevel: new Prisma.Decimal(5),
      unit: p.unit,
      location: p.category.includes('PPF') ? 'PPF Vault - Shelf 1' : 'Main Warehouse - Rack B',
      status: 'ACTIVE',
      imageUrl: imagePath,
    };

    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: productPayload,
      });
      updatedCount++;
    } else {
      await prisma.product.create({
        data: productPayload,
      });
      createdCount++;
    }
  }

  console.log(`\n--- SEED COMPLETE ---`);
  console.log(`Successfully created: ${createdCount} products`);
  console.log(`Successfully updated: ${updatedCount} products`);

  const totalInDb = await prisma.product.count({ where: { tenantId } });
  console.log(`Total Active Products in Database: ${totalInDb}`);
}

function jsonParseSafe(str: string): any[] {
  try {
    return JSON.parse(str);
  } catch (e) {
    console.error('Failed to parse catalog JSON', e);
    return [];
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
