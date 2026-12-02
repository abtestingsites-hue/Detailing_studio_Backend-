import { prisma } from '../prisma';

async function backfill() {
  const unnumbered = await prisma.lead.findMany({
    where: { enquiryNumber: null },
    orderBy: { createdAt: 'asc' }
  });

  console.log(`Found ${unnumbered.length} leads without enquiryNumber.`);

  let counter = 1001;
  for (const lead of unnumbered) {
    const num = `ENQ-26-${String(counter).padStart(4, '0')}`;
    counter++;

    // Try linking to customer with matching phone
    const matchingCustomer = await prisma.customer.findUnique({
      where: {
        tenantId_phone: {
          tenantId: lead.tenantId,
          phone: lead.phone.trim()
        }
      }
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        enquiryNumber: num,
        customerId: matchingCustomer ? matchingCustomer.id : lead.customerId
      }
    });
  }

  console.log(`Successfully backfilled ${unnumbered.length} leads with formatted enterprise enquiry numbers.`);
}

backfill().catch(console.error).finally(() => prisma.$disconnect());

