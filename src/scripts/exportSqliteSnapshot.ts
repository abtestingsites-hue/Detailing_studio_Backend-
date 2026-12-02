import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function exportSnapshot() {
  console.log('Extracting verified SQLite data snapshot from dev.db...');

  const snapshot: Record<string, any[]> = {};
  const models = [
    'user',
    'employee',
    'branch',
    'customer',
    'vehicle',
    'lead',
    'service',
    'quotation',
    'quotationItem',
    'booking',
    'jobCard',
    'task',
    'projectUpdate',
    'qualityInspection',
    'sOP',
    'product',
    'inventoryMovement',
    'supplier',
    'purchaseOrder',
    'invoice',
    'invoiceItem',
    'payment',
    'expense',
    'campaign',
    'supportTicket',
    'warranty',
    'automationWorkflow',
    'communicationLog',
    'businessSetting'
  ];

  let totalRecords = 0;
  for (const model of models) {
    const records = await (prisma as any)[model].findMany();
    snapshot[model] = records;
    totalRecords += records.length;
    console.log(`  - ${model}: ${records.length} records`);
  }

  const outputPath = path.join(__dirname, '../../prisma/sqlite_snapshot.json');
  fs.writeFileSync(outputPath, JSON.stringify(snapshot, null, 2));

  console.log(`\nSnapshot successfully exported to ${outputPath}`);
  console.log(`Total entity records preserved: ${totalRecords}`);
  await prisma.$disconnect();
}

exportSnapshot().catch(err => {
  console.error('Failed to export snapshot:', err);
  process.exit(1);
});

