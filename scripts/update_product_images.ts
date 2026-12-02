import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const imageMapping: Record<string, string> = {
  'PPF-RODIM-PRO-15M': '/uploads/products/rodim_r2_matt.jpg',
  'PPF-UMI-ULT-15M': '/uploads/products/rodim_r1.jpg',
  'PPF-TPU-ROLL15M': '/uploads/products/rodim_r_star.jpg',
  'CHM-BBD-SNOW-5L': '/uploads/products/bigboyz_snow_foam.png',
  'CLT-BBD-EDG-40': '/uploads/products/microfibre_towel_550gsm.jpg',
  'MF-TOWEL-500GSM': '/uploads/products/edgeless_towel_400gsm.jpg',
  'POL-KCH-H902-1L': '/uploads/products/heavy_cut_compound.jpg',
  'CUT-COMP-1L': '/uploads/products/extreme_cut_compound.jpg',
  'FIN-POL-1L': '/uploads/products/super_finish_wax.jpg',
  'CER-GYEON-MOHS-50ML': '/uploads/products/ceramic_coating_9h_pro.png',
  'GR-COAT-50ML': '/uploads/products/graphene_coating_10h.png',
  'IRON-DECON-5L': '/uploads/products/iron_fallout_d76.jpg',
  'EXH-VALVE-DUAL': '/uploads/products/foam_lance_brass.jpg',
  'LED-BI-PROJECTOR': '/uploads/products/super_foamer.jpg',
};

async function main() {
  console.log('Updating product image URLs in database...');
  for (const [sku, img] of Object.entries(imageMapping)) {
    await prisma.product.updateMany({
      where: { sku },
      data: { imageUrl: img },
    });
    console.log(`Updated SKU: ${sku} -> ${img}`);
  }

  // Also seed high-demand products from the new catalog images
  const defaultTenant = await prisma.tenant.findFirst();
  if (defaultTenant) {
    const additionalProducts = [
      {
        tenantId: defaultTenant.id,
        sku: 'CHM-BBD-DEGR-5L',
        name: 'BigBoyz Super Degreaser pH Neutral 5 Litre',
        category: 'Liquids & Shampoos',
        brand: 'BigBoyz',
        purchasePrice: 1200,
        sellingPrice: 1950,
        retailPrice: 1950,
        wholesalePrice: 1450,
        gstRate: 18,
        hsnCode: '3402',
        stockQuantity: 24,
        unit: 'Can',
        status: 'ACTIVE',
        imageUrl: '/uploads/products/bigboyz_super_degreaser.png',
      },
      {
        tenantId: defaultTenant.id,
        sku: 'CLT-BBD-DRY-1100',
        name: 'BigBoyz 1100 GSM Monster Twist Drying Towel',
        category: 'Microfibre Cloths',
        brand: 'BigBoyz',
        purchasePrice: 650,
        sellingPrice: 1199,
        retailPrice: 1199,
        wholesalePrice: 850,
        gstRate: 5, // 5% GST for microfibre cloth
        hsnCode: '6307',
        stockQuantity: 40,
        unit: 'Piece',
        status: 'ACTIVE',
        imageUrl: '/uploads/products/microfibre_drying_towel_1100gsm.jpg',
      },
      {
        tenantId: defaultTenant.id,
        sku: 'PPF-RODIM-R1-15M',
        name: 'Rodim R1 Optical Clear Gloss TPU Film (15m x 1.52m)',
        category: 'PPF (Paint Protection Film)',
        brand: 'Rodim',
        purchasePrice: 38000,
        sellingPrice: 72000,
        retailPrice: 72000,
        wholesalePrice: 56000,
        gstRate: 18,
        hsnCode: '3919',
        stockQuantity: 8,
        unit: 'Roll',
        status: 'ACTIVE',
        imageUrl: '/uploads/products/rodim_r1.jpg',
      },
      {
        tenantId: defaultTenant.id,
        sku: 'COAT-OBSIDIAN-50ML',
        name: 'Obsidian Lifetime Graphene Hard Coating 50ml',
        category: 'Ceramic & Graphene Coatings',
        brand: 'Graphene Pro',
        purchasePrice: 5500,
        sellingPrice: 14500,
        retailPrice: 14500,
        wholesalePrice: 9500,
        gstRate: 18,
        hsnCode: '3405',
        stockQuantity: 15,
        unit: 'Bottle',
        status: 'ACTIVE',
        imageUrl: '/uploads/products/obsidian_coating.png',
      },
    ];

    for (const p of additionalProducts) {
      const exists = await prisma.product.findFirst({
        where: { tenantId: defaultTenant.id, sku: p.sku },
      });
      if (!exists) {
        await prisma.product.create({ data: p as any });
        console.log(`Created new catalog product: ${p.sku} (${p.name})`);
      } else {
        await prisma.product.update({
          where: { id: exists.id },
          data: { imageUrl: p.imageUrl },
        });
      }
    }
  }

  console.log('All product images successfully synchronized in database!');
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
