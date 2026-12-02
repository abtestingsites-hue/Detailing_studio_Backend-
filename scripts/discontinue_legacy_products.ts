import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  const catalogPath = path.join(__dirname, 'products_108_catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const new108Skus = catalog.map((p: any) => p.sku);

  console.log('108 Skus count in catalog:', new108Skus.length);

  const totalBefore = await prisma.product.count();
  const activeBefore = await prisma.product.count({ where: { status: { not: 'DISCONTINUED' } } });
  console.log('Total in DB:', totalBefore, 'Active before:', activeBefore);

  const updateRes = await prisma.product.updateMany({
    where: { sku: { notIn: new108Skus } },
    data: { status: 'DISCONTINUED' }
  });
  console.log('Updated legacy products to DISCONTINUED:', updateRes.count);

  const activeAfter = await prisma.product.count({ where: { status: { not: 'DISCONTINUED' } } });
  console.log('Active products in DB now:', activeAfter);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
