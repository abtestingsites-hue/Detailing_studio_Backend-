import { PrismaClient, Prisma } from '@prisma/client';
import { getDefaultTenantId } from '../middleware/tenant';
import crypto from 'crypto';

const prisma = new PrismaClient();

export async function seedDemoDataset(targetTenantId?: string) {
  const tenantId = targetTenantId || (await getDefaultTenantId());
  console.log(`[SeedDemoDataset] Initiating stable synthetic demo dataset for tenant: ${tenantId}`);

  // 1. Clean up duplicate test artifacts of "Meera Nair" and "Aarav Patel" (keep only the original/primary)
  const duplicateMeeras = await prisma.customer.findMany({
    where: { tenantId, name: 'Meera Nair' },
    orderBy: { createdAt: 'asc' },
  });

  if (duplicateMeeras.length > 1) {
    const keepPrimary = duplicateMeeras[0];
    const toRemove = duplicateMeeras.slice(1);
    console.log(`[SeedDemoDataset] Consolidating ${toRemove.length} duplicate Meera Nair records into primary ID ${keepPrimary.id}`);
    for (const dup of toRemove) {
      await prisma.vehicle.updateMany({ where: { customerId: dup.id }, data: { customerId: keepPrimary.id } });
      await prisma.jobCard.updateMany({ where: { customerId: dup.id }, data: { customerId: keepPrimary.id } });
      await prisma.quotation.updateMany({ where: { customerId: dup.id }, data: { customerId: keepPrimary.id } });
      await prisma.invoice.updateMany({ where: { customerId: dup.id }, data: { customerId: keepPrimary.id } });
      await prisma.lead.updateMany({ where: { customerId: dup.id }, data: { customerId: keepPrimary.id } });
      await prisma.customer.delete({ where: { id: dup.id } });
    }
  }

  // 2. Definitive 15 Synthetic Customers dataset with unique synthetic phones
  const DEMO_CUSTOMERS = [
    {
      code: 'AS-CUST-1001',
      name: 'Aarav Patel',
      phone: '+91 98450 10001',
      email: 'aarav.patel@horizonventures.in',
      city: 'Coimbatore',
      area: 'Race Course',
      customerType: 'VIP',
      vehicle: {
        type: 'CAR',
        brand: 'BMW',
        model: 'M340i xDrive',
        variant: 'LCI Shadowline',
        year: 2024,
        color: 'Tanzanite Blue Metallic',
        reg: 'TN-38-BZ-3400',
        fuel: 'Petrol',
        odo: 8400,
      },
      enquiry: {
        number: 'ENQ-26-1001',
        stage: 'CONSULTATION',
        priority: 'URGENT',
        source: 'INSTAGRAM',
        service: 'Full Body TPU PPF Package',
        budget: 125000,
        assignedTo: 'Karthik Raja',
        notes: 'Customer specifically requested self-healing TPU with hydrophobic topcoat. Wants precision tucked edges on bonnet and mirrors.',
      },
    },
    {
      code: 'AS-CUST-1002',
      name: 'Meera Nair',
      phone: '+91 98450 10002',
      email: 'meera.nair@coimbatoretextiles.com',
      city: 'Coimbatore',
      area: 'RS Puram',
      customerType: 'PREMIUM',
      vehicle: {
        type: 'CAR',
        brand: 'Mercedes-Benz',
        model: 'C-Class C200',
        variant: 'AMG Line',
        year: 2023,
        color: 'Selenite Grey',
        reg: 'TN-38-CC-2020',
        fuel: 'Petrol',
        odo: 16200,
      },
      enquiry: {
        number: 'ENQ-26-1002',
        stage: 'QUOTATION_SENT',
        priority: 'HIGH',
        source: 'WEBSITE',
        service: 'Full Interior Detailing',
        budget: 7500,
        assignedTo: 'Pooja Hegde',
        notes: 'Coffee spill stain on rear passenger nappa leather. Requested chemical-free steam extraction and leather collagen feed.',
      },
    },
    {
      code: 'AS-CUST-1003',
      name: 'Karthik Raj',
      phone: '+91 98450 10003',
      email: 'karthik.raj@ridersclub.in',
      city: 'Coimbatore',
      area: 'Peelamedu',
      customerType: 'REGULAR',
      vehicle: {
        type: 'BIKE',
        brand: 'Royal Enfield',
        model: 'Continental GT 650',
        variant: 'Apex Grey Twin',
        year: 2024,
        color: 'Dux Deluxe Chrome',
        reg: 'TN-38-GT-0650',
        fuel: 'Petrol',
        odo: 4300,
      },
      enquiry: {
        number: 'ENQ-26-1003',
        stage: 'WON',
        priority: 'HIGH',
        source: 'WHATSAPP',
        service: 'Superbike 9H Ceramic Shield & Tank PPF',
        budget: 5499,
        assignedTo: 'Vikramaditya Rao',
        notes: 'Twin chrome exhaust pipes require de-bluing and ceramic seal up to 800°C. Fuel tank requires self-healing film.',
      },
    },
    {
      code: 'AS-CUST-1004',
      name: 'Priya Sharma',
      phone: '+91 98450 10004',
      email: 'priya.sharma@healthcare.org',
      city: 'Coimbatore',
      area: 'Saibaba Colony',
      customerType: 'REGULAR',
      vehicle: {
        type: 'CAR',
        brand: 'Hyundai',
        model: 'Creta',
        variant: 'SX(O) Turbo',
        year: 2024,
        color: 'Abyss Black',
        reg: 'TN-38-CR-9921',
        fuel: 'Petrol',
        odo: 11200,
      },
      enquiry: {
        number: 'ENQ-26-1004',
        stage: 'QUALIFIED',
        priority: 'MEDIUM',
        source: 'META_ADS',
        service: '3-Year Ceramic Coating',
        budget: 19999,
        assignedTo: 'Pooja Hegde',
        notes: 'Dark car showing wash swirls from apartment watchman washing. Enquired about dual-layer ceramic with 3-year warranty.',
      },
    },
    {
      code: 'AS-CUST-1005',
      name: 'Vikram Reddy',
      phone: '+91 98450 10005',
      email: 'vikram.reddy@agrofarms.com',
      city: 'Coimbatore',
      area: 'Avinashi Road',
      customerType: 'VIP',
      vehicle: {
        type: 'CAR',
        brand: 'Toyota',
        model: 'Fortuner Legender',
        variant: '4x4 AT',
        year: 2023,
        color: 'Platinum Pearl White',
        reg: 'TN-38-FR-4455',
        fuel: 'Diesel',
        odo: 28500,
      },
      enquiry: {
        number: 'ENQ-26-1005',
        stage: 'NEGOTIATION',
        priority: 'HIGH',
        source: 'REFERRAL',
        service: 'Full Front PPF Package',
        budget: 35000,
        assignedTo: 'Karthik Raja',
        notes: 'Frequent highway trips between Coimbatore and Bengaluru. Heavy stone chips on front bumper. Wants full front TPU + door edges.',
      },
    },
    {
      code: 'AS-CUST-1006',
      name: 'Sanjay Kumar',
      phone: '+91 98450 10006',
      email: 'sanjay.k@automotives.in',
      city: 'Coimbatore',
      area: 'Gandhipuram',
      customerType: 'REGULAR',
      vehicle: {
        type: 'BIKE',
        brand: 'Kawasaki',
        model: 'Ninja 650',
        variant: 'KRT Edition',
        year: 2023,
        color: 'Lime Green / Ebony',
        reg: 'TN-38-KW-6500',
        fuel: 'Petrol',
        odo: 7900,
      },
      enquiry: {
        number: 'ENQ-26-1006',
        stage: 'CONTACTED',
        priority: 'MEDIUM',
        source: 'GOOGLE_BUSINESS',
        service: 'Superbike 9H Ceramic Shield & Tank PPF',
        budget: 3999,
        assignedTo: 'Vikramaditya Rao',
        notes: 'Monsoon chain grime and chain slack. Wants deep chain wash, ultrasonic cleaning, and high-temp spray on rear swingarm.',
      },
    },
    {
      code: 'AS-CUST-1007',
      name: 'Nithya Krishnan',
      phone: '+91 98450 10007',
      email: 'nithya.k@designstudio.co',
      city: 'Coimbatore',
      area: 'Tatabad',
      customerType: 'PREMIUM',
      vehicle: {
        type: 'CAR',
        brand: 'Audi',
        model: 'A4',
        variant: 'Technology 40 TFSI',
        year: 2024,
        color: 'Navarra Blue Metallic',
        reg: 'TN-38-AU-4004',
        fuel: 'Petrol',
        odo: 6200,
      },
      enquiry: {
        number: 'ENQ-26-1007',
        stage: 'CONSULTATION',
        priority: 'HIGH',
        source: 'INSTAGRAM',
        service: '5-Year Graphene Coating',
        budget: 29999,
        assignedTo: 'Pooja Hegde',
        notes: 'Client loves the deep gloss of dark blue paint and requested reduced heat absorption to prevent hard water spotting.',
      },
    },
    {
      code: 'AS-CUST-1008',
      name: 'Rahul Verma',
      phone: '+91 98450 10008',
      email: 'rahul.verma@techsolutions.in',
      city: 'Coimbatore',
      area: 'Saravanampatti',
      customerType: 'REGULAR',
      vehicle: {
        type: 'BIKE',
        brand: 'KTM',
        model: '390 Duke',
        variant: 'Gen 3',
        year: 2024,
        color: 'Electronic Orange',
        reg: 'TN-38-KT-3900',
        fuel: 'Petrol',
        odo: 3100,
      },
      enquiry: {
        number: 'ENQ-26-1008',
        stage: 'NEW',
        priority: 'MEDIUM',
        source: 'WEBSITE',
        service: 'Superbike 9H Ceramic Shield & Tank PPF',
        budget: 3500,
        assignedTo: 'Karthik Raja',
        notes: 'Submitted online web inquiry. Wants fuel tank PPF, custom tail tidy and bar-end mirror retrofit.',
      },
    },
    {
      code: 'AS-CUST-1009',
      name: 'Deepak Nair',
      phone: '+91 98450 10009',
      email: 'deepak.nair@offroadclub.in',
      city: 'Coimbatore',
      area: 'Vadavalli',
      customerType: 'VIP',
      vehicle: {
        type: 'CAR',
        brand: 'Mahindra',
        model: 'Thar Roxx 4x4',
        variant: 'AX7L AT',
        year: 2024,
        color: 'Stealth Black',
        reg: 'TN-38-TH-4400',
        fuel: 'Diesel',
        odo: 5800,
      },
      enquiry: {
        number: 'ENQ-26-1009',
        stage: 'QUOTATION_SENT',
        priority: 'HIGH',
        source: 'WALK_IN',
        service: 'Active Ambient Lighting (64-Colour Multi-Zone)',
        budget: 55000,
        assignedTo: 'Vikramaditya Rao',
        notes: 'Walked in to studio bay. Enquired about custom LED headlights, underbody stone chip deadening, and ambient lighting.',
      },
    },
    {
      code: 'AS-CUST-1010',
      name: 'Akash Menon',
      phone: '+91 98450 10010',
      email: 'akash.menon@superbikes.org',
      city: 'Coimbatore',
      area: 'Kovaipudur',
      customerType: 'VIP',
      vehicle: {
        type: 'BIKE',
        brand: 'BMW',
        model: 'S1000RR',
        variant: 'M Package',
        year: 2024,
        color: 'Light White / M Motorsport',
        reg: 'TN-38-RR-1000',
        fuel: 'Petrol',
        odo: 2100,
      },
      enquiry: {
        number: 'ENQ-26-1010',
        stage: 'WON',
        priority: 'URGENT',
        source: 'REFERRAL',
        service: 'Superbike 9H Ceramic Shield & Tank PPF',
        budget: 18000,
        assignedTo: 'Vikramaditya Rao',
        notes: 'Track bike preparation. Full carbon fiber wheel coating, ceramic protection on fairing decals and titanium Akrapovic header.',
      },
    },
    {
      code: 'AS-CUST-1011',
      name: 'Naveen Kumar',
      phone: '+91 98450 10011',
      email: 'naveen.kumar@capitalholdings.com',
      city: 'Coimbatore',
      area: 'Race Course Road',
      customerType: 'VIP',
      vehicle: {
        type: 'CAR',
        brand: 'Porsche',
        model: '911 Carrera S',
        variant: '992 AeroKit',
        year: 2024,
        color: 'Guards Red',
        reg: 'TN-38-PO-0911',
        fuel: 'Petrol',
        odo: 3900,
      },
      enquiry: {
        number: 'ENQ-26-1011',
        stage: 'NEGOTIATION',
        priority: 'URGENT',
        source: 'REFERRAL',
        service: 'Full Body TPU PPF Package',
        budget: 145000,
        assignedTo: 'Vikramaditya Rao',
        notes: 'High-profile sports car. Customer demands 100% cleanroom environment installation, wrapped edges on flared rear wheel arches.',
      },
    },
    {
      code: 'AS-CUST-1012',
      name: 'Divya Raman',
      phone: '+91 98450 10012',
      email: 'divya.raman@chennaiauto.in',
      city: 'Coimbatore',
      area: 'Sivananda Colony',
      customerType: 'REGULAR',
      vehicle: {
        type: 'CAR',
        brand: 'Honda',
        model: 'City',
        variant: 'ZX e:HEV Hybrid',
        year: 2023,
        color: 'Radiant Red Metallic',
        reg: 'TN-38-HC-5511',
        fuel: 'Hybrid',
        odo: 21000,
      },
      enquiry: {
        number: 'ENQ-26-1012',
        stage: 'CONTACTED',
        priority: 'LOW',
        source: 'CAMPAIGN',
        service: 'Interior Deep Cleaning',
        budget: 3500,
        assignedTo: 'Pooja Hegde',
        notes: 'Followed up via telephone. Customer interested in monsoon interior dehumidification and AC antimicrobial duct cleaning.',
      },
    },
    {
      code: 'AS-CUST-1013',
      name: 'Arjun Kumar',
      phone: '+91 98450 10013',
      email: 'arjun.k@vwenthusiasts.in',
      city: 'Coimbatore',
      area: 'Singanallur',
      customerType: 'REGULAR',
      vehicle: {
        type: 'CAR',
        brand: 'Volkswagen',
        model: 'Virtus',
        variant: 'GT Plus 1.5 TSI',
        year: 2023,
        color: 'Wild Cherry Red',
        reg: 'TN-38-VW-1500',
        fuel: 'Petrol',
        odo: 17400,
      },
      enquiry: {
        number: 'ENQ-26-1013',
        stage: 'QUALIFIED',
        priority: 'MEDIUM',
        source: 'INSTAGRAM',
        service: 'Two-Stage Paint Correction',
        budget: 7999,
        assignedTo: 'Karthik Raja',
        notes: 'Heavy swirl marks from commercial car wash brushes. Demonstrated dual-action correction test spot on front fender.',
      },
    },
    {
      code: 'AS-CUST-1014',
      name: 'Rohan Das',
      phone: '+91 98450 10014',
      email: 'rohan.das@aerospace.org',
      city: 'Coimbatore',
      area: 'Ramanathapuram',
      customerType: 'PREMIUM',
      vehicle: {
        type: 'CAR',
        brand: 'Tata',
        model: 'Safari',
        variant: 'Accomplished+ Dark Edition',
        year: 2024,
        color: 'Oberon Black',
        reg: 'TN-38-TS-7788',
        fuel: 'Diesel',
        odo: 9200,
      },
      enquiry: {
        number: 'ENQ-26-1014',
        stage: 'NEW',
        priority: 'HIGH',
        source: 'WHATSAPP',
        service: '3-Year Ceramic Coating',
        budget: 19999,
        assignedTo: 'Pooja Hegde',
        notes: 'Brand new delivery taken 3 days ago. Wants to preserve dark metallic paint before water spot etching begins.',
      },
    },
    {
      code: 'AS-CUST-1015',
      name: 'Swetha Iyer',
      phone: '+91 98450 10015',
      email: 'swetha.iyer@fintech.in',
      city: 'Coimbatore',
      area: 'Ganapathy',
      customerType: 'REGULAR',
      vehicle: {
        type: 'CAR',
        brand: 'Hyundai',
        model: 'i20',
        variant: 'N Line N8 DCT',
        year: 2023,
        color: 'Thunder Blue with Phantom Black Roof',
        reg: 'TN-38-HY-2020',
        fuel: 'Petrol',
        odo: 14000,
      },
      enquiry: {
        number: 'ENQ-26-1015',
        stage: 'LOST',
        priority: 'LOW',
        source: 'META_ADS',
        service: 'Full Car Detailing',
        budget: 4999,
        assignedTo: 'Karthik Raja',
        notes: 'Customer postponed detailing to next financial quarter due to family travel out of state.',
      },
    },
  ];

  let custCount = 0;
  let leadCount = 0;

  for (const item of DEMO_CUSTOMERS) {
    // 1. Upsert Customer
    const customer = await prisma.customer.upsert({
      where: {
        tenantId_phone: { tenantId, phone: item.phone },
      },
      update: {
        name: item.name,
        email: item.email,
        city: item.city,
        area: item.area,
        customerType: item.customerType,
        customerCode: item.code,
      },
      create: {
        tenantId,
        customerCode: item.code,
        name: item.name,
        phone: item.phone,
        whatsapp: item.phone,
        email: item.email,
        city: item.city,
        area: item.area,
        customerType: item.customerType,
        lifetimeValue: new Prisma.Decimal(item.enquiry.budget),
      },
    });
    custCount++;

    // 2. Upsert Vehicle
    const vehicle = await prisma.vehicle.upsert({
      where: {
        tenantId_registrationNumber: { tenantId, registrationNumber: item.vehicle.reg },
      },
      update: {
        customerId: customer.id,
        brand: item.vehicle.brand,
        model: item.vehicle.model,
        variant: item.vehicle.variant,
        year: item.vehicle.year,
        color: item.vehicle.color,
        fuelType: item.vehicle.fuel,
        odometer: item.vehicle.odo,
      },
      create: {
        tenantId,
        customerId: customer.id,
        type: item.vehicle.type,
        brand: item.vehicle.brand,
        model: item.vehicle.model,
        variant: item.vehicle.variant,
        year: item.vehicle.year,
        color: item.vehicle.color,
        registrationNumber: item.vehicle.reg,
        fuelType: item.vehicle.fuel,
        odometer: item.vehicle.odo,
      },
    });

    // 3. Upsert Lead / Enquiry
    const existingLead = await prisma.lead.findFirst({
      where: { tenantId, enquiryNumber: item.enquiry.number },
    });

    const requestedServicesData = JSON.stringify([
      {
        serviceName: item.enquiry.service,
        category: item.vehicle.type === 'BIKE' ? 'BIKE_DETAILING' : 'CAR_DETAILING',
        package: 'Studio Signature Package',
        estimatedAmount: item.enquiry.budget,
        brandPreference: 'AutoStudio Certified',
        warrantyMonths: 24,
      },
    ]);

    let leadId: string;
    if (existingLead) {
      const updated = await prisma.lead.update({
        where: { id: existingLead.id },
        data: {
          customerId: customer.id,
          customerName: item.name,
          phone: item.phone,
          customerWhatsapp: item.phone,
          email: item.email,
          city: item.city,
          area: item.area,
          vehicleType: item.vehicle.type,
          vehicleCategory: item.vehicle.type === 'BIKE' ? 'PREMIUM_BIKE' : 'SEDAN',
          vehicleBrand: item.vehicle.brand,
          vehicleModel: item.vehicle.model,
          vehicleRegistration: item.vehicle.reg,
          vehicleYear: item.vehicle.year,
          vehicleColor: item.vehicle.color,
          requiredService: item.enquiry.service,
          requestedServices: requestedServicesData,
          budget: new Prisma.Decimal(item.enquiry.budget),
          source: item.enquiry.source,
          priority: item.enquiry.priority,
          status: item.enquiry.stage,
          assignedTo: item.enquiry.assignedTo,
          notes: item.enquiry.notes,
          convertedCustomerId: item.enquiry.stage === 'WON' ? customer.id : null,
        },
      });
      leadId = updated.id;
    } else {
      const created = await prisma.lead.create({
        data: {
          tenantId,
          enquiryNumber: item.enquiry.number,
          customerId: customer.id,
          customerName: item.name,
          phone: item.phone,
          customerWhatsapp: item.phone,
          email: item.email,
          city: item.city,
          area: item.area,
          vehicleType: item.vehicle.type,
          vehicleCategory: item.vehicle.type === 'BIKE' ? 'PREMIUM_BIKE' : 'SEDAN',
          vehicleBrand: item.vehicle.brand,
          vehicleModel: item.vehicle.model,
          vehicleRegistration: item.vehicle.reg,
          vehicleYear: item.vehicle.year,
          vehicleColor: item.vehicle.color,
          requiredService: item.enquiry.service,
          requestedServices: requestedServicesData,
          budget: new Prisma.Decimal(item.enquiry.budget),
          source: item.enquiry.source,
          priority: item.enquiry.priority,
          status: item.enquiry.stage,
          assignedTo: item.enquiry.assignedTo,
          notes: item.enquiry.notes,
          convertedCustomerId: item.enquiry.stage === 'WON' ? customer.id : null,
        },
      });
      leadId = created.id;
    }
    leadCount++;

    // 4. Ensure timeline activities exist for the lead
    const activityCount = await prisma.leadActivity.count({ where: { leadId } });
    if (activityCount === 0) {
      await prisma.leadActivity.createMany({
        data: [
          {
            leadId,
            type: 'NOTE',
            summary: `Initial enquiry logged via ${item.enquiry.source}`,
            details: item.enquiry.notes,
            author: item.enquiry.assignedTo,
          },
          {
            leadId,
            type: 'CALL',
            summary: 'Telephone consultation conducted',
            details: `Contacted customer on ${item.phone}. Reviewed requirements for ${item.enquiry.service}. Stage set to ${item.enquiry.stage}.`,
            author: item.enquiry.assignedTo,
          },
        ],
      });
    }

    // 5. For WON leads (e.g. Karthik Raj Continental GT, Akash Menon S1000RR), ensure connected Job Card exists
    if (item.enquiry.stage === 'WON') {
      const existingJc = await prisma.jobCard.findFirst({
        where: { tenantId, vehicleId: vehicle.id },
      });

      if (!existingJc) {
        const jcNumber = `JC-26-${Math.floor(2000 + Math.random() * 8000)}`;
        const trackingToken = crypto.randomBytes(16).toString('hex');
        const delivery = new Date();
        delivery.setDate(delivery.getDate() + 2);

        await prisma.jobCard.create({
          data: {
            tenantId,
            jobCardNumber: jcNumber,
            trackingToken,
            customerId: customer.id,
            vehicleId: vehicle.id,
            serviceAdvisor: item.enquiry.assignedTo,
            technicians: 'Ravi Sharma, Suresh K',
            status: 'IN_PROGRESS',
            priority: 'HIGH',
            servicesList: item.enquiry.service,
            estimatedCost: new Prisma.Decimal(item.enquiry.budget),
            advancePaid: new Prisma.Decimal(item.enquiry.budget).mul(0.5).toDecimalPlaces(2),
            estimatedDeliveryDate: delivery,
            customerNotes: item.enquiry.notes,
            serviceItems: {
              create: [
                {
                  serviceName: item.enquiry.service,
                  category: item.vehicle.type === 'BIKE' ? 'BIKE_DETAILING' : 'CAR_DETAILING',
                  imageUrl: item.vehicle.type === 'BIKE' ? '/images/services/fallback_bike_detailing.svg' : '/images/services/fallback_car_detailing.svg',
                  description: item.enquiry.notes,
                  productBrand: 'AutoStudio Certified',
                  package: 'Studio Signature Shield',
                  labourCharge: new Prisma.Decimal(item.enquiry.budget).mul(0.3).toDecimalPlaces(2),
                  materialCharge: new Prisma.Decimal(item.enquiry.budget).mul(0.7).toDecimalPlaces(2),
                  warranty: '24 Months Studio Shield',
                  status: 'IN_PROGRESS',
                  checklist: JSON.stringify([
                    { step: 'Pre-inspection & surface decontamination', completed: true },
                    { step: 'Paint correction and defect leveling', completed: true },
                    { step: 'Ceramic / PPF precision application', completed: false },
                    { step: 'IR lamp curing & quality check', completed: false },
                  ]),
                  assignedTechnician: 'Ravi Sharma',
                },
              ],
            },
            tasks: {
              create: [
                {
                  title: 'Panel Decontamination & Inspection',
                  description: 'Iron fallout decontamination and scratch mapping',
                  assignedTo: 'Ravi Sharma',
                  status: 'COMPLETED',
                },
                {
                  title: 'Core Application & Curing',
                  description: 'Execute ceramic coating / PPF installation in clean bay',
                  assignedTo: 'Suresh K',
                  status: 'IN_PROGRESS',
                },
              ],
            },
          },
        });
      }
    }
  }

  console.log(`[SeedDemoDataset] Completed successfully! Customers upserted: ${custCount}, Enquiries upserted: ${leadCount}`);
}

// Auto-run if executed directly
if (require.main === module) {
  seedDemoDataset()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

