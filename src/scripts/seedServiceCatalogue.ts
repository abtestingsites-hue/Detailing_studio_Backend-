import { PrismaClient, Prisma } from '@prisma/client';
import { getDefaultTenantId } from '../middleware/tenant';

const prisma = new PrismaClient();

export async function seedServiceCatalogue(targetTenantId?: string) {
  const tenantId = targetTenantId || (await getDefaultTenantId());
  console.log(`[SeedServiceCatalogue] Seeding services for tenant: ${tenantId}`);

  const servicesData = [
    // ==========================================
    // 1. CAR DETAILING
    // ==========================================
    {
      category: 'CAR_DETAILING',
      name: 'Exterior Foam Wash',
      description: 'Touchless snow foam pre-wash, pH-neutral contact wash, wheel face decontamination, and hydrophobic streak-free dry.',
      durationHours: 1.0,
      basePrice: 299,
      labourCost: 100,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 0,
      imageUrl: 'https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Removes road grime without micro-marring', 'pH-neutral formulation safe for existing waxes/coatings', 'Streak-free gloss finish']),
      processSteps: JSON.stringify(['High-pressure wheel rim rinse', 'Dense snow foam dwell for 5 mins', 'Two-bucket grit guard contact wash', 'Plush microfiber blow dry', 'Tyre satin dressing']),
      includedActivities: JSON.stringify(['Pre-wash rinse', 'Snow foam', 'Hand wash', 'Tyre shine', 'Glass wipe']),
      excludedActivities: JSON.stringify(['Clay bar decontamination', 'Interior vacuuming', 'Paint correction']),
      brands: JSON.stringify(['Koch Chemie', 'CarPro', 'Gyeon']),
      popular: true,
      skillCategory: 'DETAILING',
      customerFacing: 'Revitalize your car exterior with our signature foam pre-wash and scratch-free detailing protocol.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Premium Exterior Wash',
      description: 'Advanced 3-stage exterior decon wash with iron fallout dissolving, tar removal, and spray ceramic gloss sealant application.',
      durationHours: 1.5,
      basePrice: 599,
      labourCost: 200,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 1,
      imageUrl: 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Chemical decontamination of embedded brake dust', '30-day hydrophobic slickness shield', 'Intense mirror reflection']),
      processSteps: JSON.stringify(['Iron fallout decontamination', 'Snow foam soak', 'Wheel arch pressure wash', 'Two-bucket contact wash', 'Spray ceramic sealant buff']),
      includedActivities: JSON.stringify(['Iron decontamination', 'Wheel barrel deep clean', 'Spray ceramic sealant', 'Exhaust tip polish']),
      excludedActivities: JSON.stringify(['Interior cleaning', 'Machine polishing']),
      brands: JSON.stringify(['Koch Chemie', 'Meguiar\'s']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Deep decontamination wash topped with a 30-day ceramic gloss booster.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Interior Deep Cleaning',
      description: 'Thermal steam extraction of fabric upholstery, high-pressure air purge of crevices, and hospital-grade interior sanitization.',
      durationHours: 3.0,
      basePrice: 1499,
      labourCost: 500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 3,
      imageUrl: 'https://images.unsplash.com/photo-1583267746897-2cf415887172?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Eliminates 99.9% of bacteria and allergen buildup', 'Removes deep ground-in carpet stains', 'Restores OEM matte finish on dashboard']),
      processSteps: JSON.stringify(['High CFM dry vacuuming', 'Tornador pneumatic vent purging', 'Steam extraction of seats & floor mats', 'UV anti-static dashboard dressing', 'Odor neutralizer fogging']),
      includedActivities: JSON.stringify(['Seat deep scrub', 'Roof liner dry cleaning', 'Floor mat extraction', 'Trunk vacuuming', 'AC vent sanitization']),
      excludedActivities: JSON.stringify(['Exterior wash', 'Leather recolouring']),
      brands: JSON.stringify(['Koch Chemie Pol Star', '3D Upholstery']),
      popular: true,
      skillCategory: 'DETAILING',
      customerFacing: 'Medical-grade cabin sanitization and steam deep-cleaning for a factory-fresh cabin.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Full Interior Detailing',
      description: 'Complete cabin restoration with leather deep cleansing, conditioner feed, hot water extraction, and anti-bacterial ozone treatment.',
      durationHours: 4.5,
      basePrice: 2499,
      labourCost: 1000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 6,
      imageUrl: 'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Complete leather rejuvenation preventing cracks', 'Crystal clear haze-free interior glass', 'Odor-free sterilized cabin']),
      processSteps: JSON.stringify(['Seat removal inspection', 'Deep shampoo extraction', 'Horsehair brush leather scrubbing', 'Ceramic leather feeder balm', 'Ozone air purification cycle']),
      includedActivities: JSON.stringify(['All seats and carpets', 'Dashboard & door cards', 'Roof lining & boot', 'Leather feeder balm', 'Ozone treatment']),
      excludedActivities: JSON.stringify(['Exterior polishing']),
      brands: JSON.stringify(['Gyeon Leather Shield', 'Colourlock']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'The pinnacle of interior luxury restoration: deep cleansing, leather nourishment, and ozone purification.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Full Car Detailing',
      description: 'Signature studio package combining multi-stage exterior decon, single-stage gloss enhancement polish, and complete interior deep spa.',
      durationHours: 6.0,
      basePrice: 3499,
      labourCost: 1500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 6,
      imageUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Restores deep gloss and clarity', 'Comprehensive 360 inside-out perfection', 'Long-lasting synthetic paint sealant']),
      processSteps: JSON.stringify(['Full decon foam wash', 'Clay bar treatment', 'Single-stage dual action machine polish', 'Deep interior steam cleaning', 'Wheel arch & engine bay dressing']),
      includedActivities: JSON.stringify(['Decon wash', 'Clay bar', 'Machine polish', 'Interior deep clean', 'Engine dressing', 'Glass polishing']),
      excludedActivities: JSON.stringify(['Multi-stage wet sanding', 'Ceramic coating application']),
      brands: JSON.stringify(['Rupes', 'Koch Chemie', 'CarPro']),
      popular: true,
      recommended: true,
      skillCategory: 'DETAILING',
      customerFacing: 'Complete bumper-to-bumper transformation: machine gloss restoration + interior spa.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Engine Bay Detailing',
      description: 'Safe low-moisture engine bay degreasing, steam cleansing of plastic shrouds, and satin heat-resistant protective dressing.',
      durationHours: 1.5,
      basePrice: 999,
      labourCost: 500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 3,
      imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Safely removes heavy grease and road grime', 'Prevents electrical connector corrosion', 'Showroom-grade OEM satin engine finish']),
      processSteps: JSON.stringify(['Cover sensitive electronics & alternator', 'Citrus bio-degreaser application', 'Detail brush agitation', 'Low moisture steam rinse', 'Dielectric dressing & cure']),
      includedActivities: JSON.stringify(['Under-hood shroud clean', 'Engine cover scrub', 'Hose dressing', 'Battery terminal grease']),
      excludedActivities: JSON.stringify(['Engine dismounting', 'Mechanical repairs']),
      brands: JSON.stringify(['Koch Chemie Motorplast', 'Bilt Hamber']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Safe, moisture-isolated degreasing and heat-resistant dressing for your engine bay.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Leather Conditioning & Ceramic Feed',
      description: 'pH-balanced leather deep pores extraction followed by collagen-infused nourishment cream and matte UV-blocking ceramic layer.',
      durationHours: 2.0,
      basePrice: 999,
      labourCost: 500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 6,
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Restores soft supple leather texture', 'Prevents dye transfer from denim jeans', 'Non-greasy, OEM factory matte feel']),
      processSteps: JSON.stringify(['Vacuum seams & stitching', 'Foam brush agitation', 'Warm microfiber wipe-down', 'Deep conditioning soak', 'Buffing off excess balm']),
      includedActivities: JSON.stringify(['Front & rear seats', 'Steering wheel', 'Door armrests', 'Gear gaiter']),
      excludedActivities: JSON.stringify(['Leather tear repair']),
      brands: JSON.stringify(['Colourlock', 'Gyeon Q2 LeatherCoat']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Protect your luxury leather against cracking, UV drying, and dye transfer.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Headlight Restoration',
      description: 'Multi-stage wet sanding of yellowed polycarbonate lenses, compounding, optical polish, and 2K UV hardcoat clear sealant.',
      durationHours: 1.5,
      basePrice: 999,
      labourCost: 500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 12,
      imageUrl: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Increases night-time driving illumination by up to 60%', 'Permanent UV sealant prevents re-yellowing', 'Passes road safety fitness compliance']),
      processSteps: JSON.stringify(['Surrounding paint masking', '1000/2000/3000 grit wet sanding', 'Rotary optical compounding', 'IPA surface wipe', '2K UV ceramic clear coat application']),
      includedActivities: JSON.stringify(['Both headlamp units', 'Fog light polish (if polycarbonate)', 'UV ceramic coat']),
      excludedActivities: JSON.stringify(['Internal condensation repair', 'Bulb replacement']),
      brands: JSON.stringify(['3M Headlight System', 'Meguiar\'s Unigrit']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Crystal-clear restoration of hazy, yellowed headlight lenses with 1-year UV guarantee.'
    },
    {
      category: 'CAR_DETAILING',
      name: 'Alloy Wheel Cleaning and Ceramic Coating',
      description: 'Deep barrel iron removal, tar extraction, machine wheel face polish, and 9H high-temperature ceramic coating up to 800°C.',
      durationHours: 2.5,
      basePrice: 1999,
      labourCost: 1000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 12,
      imageUrl: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Brake dust slides off with a simple pressure wash', 'Heat resistant up to 800°C', 'High-gloss wheel face reflection']),
      processSteps: JSON.stringify(['Wheel face & barrel decon', 'Clay bar brake dust removal', 'Mini-polisher face polishing', 'Alcohol wipe', 'Gtechniq C5 Wheel Armour application']),
      includedActivities: JSON.stringify(['4 alloy wheels faces & outer barrels', 'Brake caliper ceramic wipe', 'Tyre sealant']),
      excludedActivities: JSON.stringify(['Wheel rim curb-rash repair']),
      brands: JSON.stringify(['Gtechniq C5', 'CarPro Dlux']),
      popular: false,
      skillCategory: 'CERAMIC',
      customerFacing: '800°C high-temperature ceramic armor for all 4 alloy wheels and calipers.'
    },

    // ==========================================
    // 2. CAR PAINT PROTECTION (CERAMIC & GRAPHENE)
    // ==========================================
    {
      category: 'CAR_PAINT_PROTECTION',
      name: '1-Year Ceramic Coating',
      description: '9H single-layer ceramic nano-matrix providing extreme hydrophobicity, UV resistance, and intense candy gloss reflection.',
      durationHours: 8.0,
      basePrice: 9999,
      labourCost: 3000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 12,
      imageUrl: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['12-Month self-cleaning hydrophobicity', 'Protection against bird droppings & tree sap', 'Gloss depth enhancement']),
      processSteps: JSON.stringify(['3-Stage decontamination', 'Single-stage correction polish', 'IPA wipe', '9H ceramic application', 'IR heat lamp cure']),
      includedActivities: JSON.stringify(['Full body painted panels', 'Headlights and tail lights', 'Exterior chrome trim']),
      excludedActivities: JSON.stringify(['Alloy wheel barrels', 'Glass coating', 'PPF wrap']),
      brands: JSON.stringify(['Gyeon Q2 One', 'CarPro Cquartz']),
      popular: false,
      skillCategory: 'CERAMIC',
      customerFacing: 'Entry-level professional 9H ceramic coating with 1-year registered warranty.'
    },
    {
      category: 'CAR_PAINT_PROTECTION',
      name: '3-Year Ceramic Coating',
      description: 'Dual-layer ceramic matrix: 9H base hardness layer topped with an ultra-slick hydrophobic topcoat for lasting swirl resistance.',
      durationHours: 12.0,
      basePrice: 14999,
      labourCost: 5000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 36,
      imageUrl: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['36-Month verifiable studio warranty', 'Two-stage dual action paint correction included', 'Water contact angle > 115°']),
      processSteps: JSON.stringify(['Chemical & mechanical decon', 'Two-stage paint correction to 90%+ defect removal', 'Gtechniq Crystal Serum Light base coat', 'EXOv4 ultra hydrophobic top coat', 'Shortwave IR baking']),
      includedActivities: JSON.stringify(['Full paintwork', 'Plastics and trims', 'Headlights & tail lamps', 'Annual checkup voucher']),
      excludedActivities: JSON.stringify(['Interior ceramic', 'Wheel removal']),
      brands: JSON.stringify(['Gtechniq CSL', 'CarPro Cquartz UK 3.0']),
      popular: true,
      recommended: true,
      skillCategory: 'CERAMIC',
      customerFacing: 'Our most popular dual-layer ceramic system with 3-year warranty and 2-stage paint correction.'
    },
    {
      category: 'CAR_PAINT_PROTECTION',
      name: '5-Year Ceramic Coating',
      description: 'Tri-layer military grade 10H ceramic shield engineered for harsh Indian tropical weather, chemical fallout, and heavy UV exposure.',
      durationHours: 16.0,
      basePrice: 21999,
      labourCost: 6000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 60,
      imageUrl: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['60-Month registered warranty certificate', '10H Pencil hardness barrier', 'Exceptional chemical resistance (pH 2 - 13)']),
      processSteps: JSON.stringify(['Multi-stage cut & refine polish', 'Base 10H nano-layer application', 'Flexible elastic mid-coat', 'Fluorine-infused hydrophobic top layer', 'Multi-panel IR curing']),
      includedActivities: JSON.stringify(['All paintwork', 'Glass hydrophobic coating', 'Wheel faces', 'Trims', 'Free 6-month inspection']),
      excludedActivities: JSON.stringify(['PPF film installation']),
      brands: JSON.stringify(['Gyeon DuraFlex', 'Feynlab Ceramic']),
      popular: false,
      skillCategory: 'CERAMIC',
      customerFacing: 'Maximum durability 10H ceramic protection for vehicle owners demanding 5 years of perfection.'
    },
    {
      category: 'CAR_PAINT_PROTECTION',
      name: '5-Year Graphene Coating',
      description: 'Next-generation reduced Graphene Oxide (rGO) coating with reduced heat absorption, anti-water spotting technology, and extreme slickness.',
      durationHours: 14.0,
      basePrice: 22999,
      labourCost: 7000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 60,
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Graphene honeycomb lattice minimizes water-spot etching', 'Lower surface temperature reduces heat rash', 'Super slick tactile feel']),
      processSteps: JSON.stringify(['Decon & 2-stage correction', 'Panel wipe prep', 'ArtDeshine / SPS Graphene application', 'IR thermal cross-linking']),
      includedActivities: JSON.stringify(['Full body paint', 'All exterior glass', 'Wheel faces', 'Plastic trim restoration']),
      excludedActivities: JSON.stringify(['Interior leather coating']),
      brands: JSON.stringify(['ArtDeshine Nano Graphene', 'Adam\'s Advanced Graphene']),
      popular: true,
      skillCategory: 'CERAMIC',
      customerFacing: 'Cutting-edge rGO Graphene technology engineered to eliminate water spotting and withstand Coimbatore heat.'
    },
    {
      category: 'CAR_PAINT_PROTECTION',
      name: 'Single-Stage Gloss Polish',
      description: 'Precision dual-action machine polish using micro-abrasive diminishing compound to eliminate light haze and boost gloss by 30%.',
      durationHours: 4.0,
      basePrice: 2799,
      labourCost: 1200,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 3,
      imageUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Removes 50–60% of superficial wash swirls', 'Restores reflective clarity on dull paint', 'Safe clearcoat retention']),
      processSteps: JSON.stringify(['Clay decon', 'DA polisher with yellow foam pad', 'Finishing polish pass', 'Carnuba or synthetic wax seal']),
      includedActivities: JSON.stringify(['Exterior decontamination', 'Machine polish', 'Wax sealant']),
      excludedActivities: JSON.stringify(['Heavy scratch removal', 'Ceramic coating']),
      brands: JSON.stringify(['Rupes Uno Protect', 'Koch Chemie M3.02']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Quick 1-step gloss enhancement perfect for newer cars or pre-sale presentation.'
    },
    {
      category: 'CAR_PAINT_PROTECTION',
      name: 'Two-Stage Paint Correction',
      description: 'Comprehensive compounding stage to remove 80–90% of swirls, scratches, and oxidation, followed by high-gloss jewel finishing pass.',
      durationHours: 7.0,
      basePrice: 5499,
      labourCost: 2500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 6,
      imageUrl: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Removes 85%+ of moderate swirls & RIDS', 'Restores optical reflection on black and dark cars', 'Prepares paint for coating adhesion']),
      processSteps: JSON.stringify(['Digital paint depth measurement', 'Medium cut microfibre pad step', 'Fine foam jeweling pad finish', 'IPA inspection under LED floodlamps']),
      includedActivities: JSON.stringify(['Compound pass', 'Finishing polish', 'Paint thickness audit', 'IPA wipe']),
      excludedActivities: JSON.stringify(['Stone chip touchup']),
      brands: JSON.stringify(['Koch Chemie H9.02 & M3.02', 'Menzerna']),
      popular: true,
      skillCategory: 'DETAILING',
      customerFacing: 'Two-stage dual action paint correction to eliminate swirls, scratches, and restore true paint depth.'
    },

    // ==========================================
    // 3. CAR PPF (PAINT PROTECTION FILM)
    // ==========================================
    {
      category: 'CAR_PPF',
      name: 'Partial Front PPF Kit',
      description: 'High-impact protection kit covering front bumper, half bonnet, half fenders, and wing mirrors with optically clear self-healing TPU.',
      durationHours: 8.0,
      basePrice: 11000,
      labourCost: 4000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 60,
      imageUrl: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Stops highway stone chips and bug splatter', 'Instant heat-activated self-healing', 'Budget-friendly front protection']),
      processSteps: JSON.stringify(['Computer pre-cut template generation', 'Slip solution alignment', 'Precision squeegee tacking', 'Edge wrapping with heat gun']),
      includedActivities: JSON.stringify(['Front bumper', 'Half hood', 'Half front fenders', 'Wing mirrors']),
      excludedActivities: JSON.stringify(['Doors', 'Roof', 'Rear quarter panels']),
      brands: JSON.stringify(['Garware Premium', 'Avery Dennison']),
      popular: false,
      skillCategory: 'PPF',
      customerFacing: 'Economical highway stone-chip protection for high-impact front zones.'
    },
    {
      category: 'CAR_PPF',
      name: 'Full Front PPF Package',
      description: 'Complete seamless coverage of entire bonnet, front bumper, full front fenders, headlights, fog lamps, and wing mirrors.',
      durationHours: 12.0,
      basePrice: 26000,
      labourCost: 9000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 84,
      imageUrl: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Zero visible film lines across entire front end', '7-Year warranty against yellowing and bubbling', 'Wrapped edges for invisible finish']),
      processSteps: JSON.stringify(['Full bonnet wrapped edge fitment', 'Bumper disassembly / sensor cutouts', 'Edge post-heating to 90°C for memory lock']),
      includedActivities: JSON.stringify(['Full bonnet', 'Full front bumper', 'Both front fenders', 'Headlights', 'Mirrors']),
      excludedActivities: JSON.stringify(['Doors and boot']),
      brands: JSON.stringify(['XPEL Ultimate Plus', 'Stek DYNOshield', 'Garware Plus']),
      popular: true,
      recommended: true,
      skillCategory: 'PPF',
      customerFacing: 'Seamless full-front coverage with fully wrapped edges and 7-year warranty.'
    },
    {
      category: 'CAR_PPF',
      name: 'Full Body TPU PPF Package',
      description: 'Comprehensive 100% vehicle wrap with 8.5-mil aliphatic TPU film. Complete protection from stone chips, vandalism, scratches, and sun damage.',
      durationHours: 32.0,
      basePrice: 65000,
      labourCost: 20000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 120,
      imageUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['10-Year non-yellowing studio warranty', 'Self-heals minor scratches under sunlight or warm water', 'Hydrophobic topcoat built into the film']),
      processSteps: JSON.stringify(['Complete panel decon & claying', 'Single-stage polish prep', 'Precision software plotter pre-cuts', 'Cleanroom environment installation', 'Final QC inspection under 5000K daylight LEDs']),
      includedActivities: JSON.stringify(['Every painted panel', 'Pillars and roof', 'Headlights and tail lights', 'Interior screen protector (free)']),
      excludedActivities: JSON.stringify(['Underbody coating']),
      brands: JSON.stringify(['Garware Aliphatic TPU', 'Stek DYNOshield', 'XPEL']),
      popular: true,
      skillCategory: 'PPF',
      customerFacing: 'The ultimate automotive shield: 100% full-body self-healing TPU wrap with 10-year warranty.'
    },
    {
      category: 'CAR_PPF',
      name: 'Matte / Stealth Finish TPU PPF',
      description: 'Transforms existing glossy factory paint into an ultra-modern satin matte sheen while providing identical 8.5-mil self-healing TPU armor.',
      durationHours: 36.0,
      basePrice: 98000,
      labourCost: 32000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 120,
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Instant OEM-grade satin matte aesthetics', 'No repainting needed — fully reversible', 'Self-healing against road gravel chips']),
      processSteps: JSON.stringify(['Panel seam cleaning', 'Full wrapped edge installation', 'Emblem re-badging', 'Post-heating at 95°C']),
      includedActivities: JSON.stringify(['Full body satin TPU', 'Free first wash voucher']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Stek DYNOmatte', 'XPEL Stealth']),
      popular: false,
      skillCategory: 'PPF',
      customerFacing: 'Convert your car into a stealth satin supercar look with permanent self-healing armor.'
    },

    // ==========================================
    // 4. BIKE DETAILING & ARMOR
    // ==========================================
    {
      category: 'BIKE_DETAILING',
      name: 'Superbike 9H Ceramic Shield & Tank PPF',
      description: 'Bespoke motorcycle protection: 9H ceramic coating on painted fairings, engine casing, wheels, and swingarm, with TPU PPF on fuel tank.',
      durationHours: 6.0,
      basePrice: 3999,
      labourCost: 1500,
      gstRate: 18,
      applicableType: 'BIKE',
      warrantyMonths: 24,
      imageUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Protects fuel tank from zipper and buckle scratches', '800°C engine and exhaust pipe heat coating', 'Deep gloss on bike fairing graphics']),
      processSteps: JSON.stringify(['Chain degreasing & wash', 'Paint correction on fairing & tank', 'Fuel tank TPU PPF wrapping', '9H ceramic coating on wheels & engine']),
      includedActivities: JSON.stringify(['Fuel tank PPF', 'Ceramic on tank & fairing', 'Engine coat', 'Exhaust polish', 'Chain lube']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Gyeon Motorcycle', 'XPEL Bike']),
      popular: true,
      recommended: true,
      skillCategory: 'CERAMIC',
      customerFacing: 'Complete superbike armor: fuel tank PPF protection + high-temp ceramic shield.'
    },
    {
      category: 'BIKE_DETAILING',
      name: 'Royal Enfield / Cruiser Deep Engine & Chrome Detail',
      description: 'Specialized cruiser care: metal polishing of engine fins, chrome exhaust decontamination, wire-spoke rust dissolving, and leather saddle treat.',
      durationHours: 4.0,
      basePrice: 1999,
      labourCost: 800,
      gstRate: 18,
      applicableType: 'BIKE',
      warrantyMonths: 6,
      imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Removes chrome oxidation & bluing on exhausts', 'Restores mirror shine on Royal Enfield engine fins', 'Rust inhibitor treatment on spokes']),
      processSteps: JSON.stringify(['Spoke chemical rust dissolving', 'Autosol metal compound on chrome headers', 'Engine fin detailing with nylon brushes', 'Saddle leather balm']),
      includedActivities: JSON.stringify(['Engine cases', 'Exhaust chrome', 'Spokes & rims', 'Leather seat balm']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Autosol Metal Polish', 'Menzerna Metal']),
      popular: false,
      skillCategory: 'DETAILING',
      customerFacing: 'Bespoke metal and chrome revitalization for Royal Enfield and cruiser motorcycles.'
    },

    // ==========================================
    // 5. CAR MODIFICATIONS
    // ==========================================
    {
      category: 'CAR_MODIFICATION',
      name: 'Valvetronic Dual Exhaust & Downpipe Upgrade',
      description: 'Grade 304 stainless steel valvetronic catback exhaust system with remote-controlled sound modes (Comfort vs Sport roar) and burnt titanium tips.',
      durationHours: 5.0,
      basePrice: 42000,
      labourCost: 8000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 24,
      imageUrl: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Switchable sound: whisper quiet or race roar at a button press', 'Reduces exhaust backpressure for improved throttle response', 'Burnt blue titanium dual exhaust tips']),
      processSteps: JSON.stringify(['OEM exhaust removal', 'Precision hanger alignment', 'Valvetronic vacuum line routing', 'Wireless remote receiver pairing', 'Dyno sound test']),
      includedActivities: JSON.stringify(['SS304 Catback system', 'Vacuum solenoid kit', 'Dual remotes', 'Installation labour']),
      excludedActivities: JSON.stringify(['ECU Stage 2 remap']),
      brands: JSON.stringify(['Armytrix', 'Remus', 'AutoStudio Performance']),
      popular: true,
      skillCategory: 'MODIFICATION',
      customerFacing: 'Remote-controlled valvetronic exhaust: whisper quiet for daily commute, aggressive race roar on demand.'
    },
    {
      category: 'CAR_MODIFICATION',
      name: 'Matrix Bi-LED Projector Retrofit & DRL Upgrade',
      description: 'Custom optical headlight upgrade featuring laser-assisted Bi-LED projectors, sequential dynamic turn signals, and programmable startup animation.',
      durationHours: 6.0,
      basePrice: 22000,
      labourCost: 4000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 24,
      imageUrl: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Razor-sharp cut-off beam with 300% more lumen output', 'Audi-style sequential DRL sweeping animation', 'Zero glare for oncoming drivers']),
      processSteps: JSON.stringify(['Headlamp oven de-sealing', 'Projector alignment on laser leveling rig', 'Butryl rubber re-sealing in pressure chamber', 'Water ingress test']),
      includedActivities: JSON.stringify(['Pair of Bi-LED laser projectors', 'Custom DRL rings', 'Wiring harnesses', 'Canbus error decoders']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Aozoom', 'Osram LED', 'NHK']),
      popular: false,
      skillCategory: 'MODIFICATION',
      customerFacing: 'Transform night-time visibility with laser-assisted Bi-LED projectors and dynamic sequential DRLs.'
    },
    {
      category: 'CAR_MODIFICATION',
      name: 'Active Ambient Lighting (64-Colour Multi-Zone)',
      description: 'Fiber-optic acrylic ambient lighting integrated into dashboard, 4 doors, footwells, and central console with app and steering controls.',
      durationHours: 4.0,
      basePrice: 7500,
      labourCost: 3000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 12,
      imageUrl: 'https://images.unsplash.com/photo-1583267746897-2cf415887172?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Mercedes-Benz style synchronized ambient glow', '64 Colours with music synchronization modes', 'Hidden OEM-style integration with no exposed wires']),
      processSteps: JSON.stringify(['Door panel removal', 'Acrylic light guide groove routing', 'Sub-controller sync', 'App calibration']),
      includedActivities: JSON.stringify(['Dashboard strip', '4 Door cards', '4 Footwells', 'Control module']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Cardi K4', 'Symphony Dynamic']),
      popular: true,
      skillCategory: 'MODIFICATION',
      customerFacing: 'Luxury 64-color ambient light upgrade with custom zones and dynamic motion patterns.'
    },

    // ==========================================
    // 6. PREMIUM ACCESSORIES
    // ==========================================
    {
      category: 'ACCESSORIES',
      name: 'Ultra-Clear 70% VLT Ceramic Window Heat Film',
      description: 'RTO-compliant high optical clarity heat-rejecting film. Rejects 99% UV rays and 92% Infrared heat without darkening the glass.',
      durationHours: 3.0,
      basePrice: 14000,
      labourCost: 3000,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 60,
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Complies with Indian 70% VLT front/rear visibility regulations', 'Reduces cabin temperatures by up to 12°C', 'Zero interference with GPS, FasTag, or cellular signals']),
      processSteps: JSON.stringify(['Glass decontamination', 'Heat shrink shaping on curved windshield', 'Slip solution squeegee fitment']),
      includedActivities: JSON.stringify(['Front windshield', 'Rear windshield', 'All side windows']),
      excludedActivities: JSON.stringify(['Sunroof film (available as add-on)']),
      brands: JSON.stringify(['Garware Ice Cool Shield', '3M Crystalline', 'Stek SMARTseries']),
      popular: true,
      skillCategory: 'PPF',
      customerFacing: 'Stay legal and cool: 70% VLT ceramic heat-rejection film that blocks 92% infrared heat.'
    },
    {
      category: 'ACCESSORIES',
      name: '4K Dual Channel Dashcam with 24H Parking Surveillance',
      description: 'Front 4K UHD + Rear 1080P dash camera with Sony STARVIS 2 sensor, supercapacitor, built-in GPS, Wi-Fi, and hardwire parking protection.',
      durationHours: 2.0,
      basePrice: 8999,
      labourCost: 1500,
      gstRate: 18,
      applicableType: 'CAR',
      warrantyMonths: 24,
      imageUrl: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=800&q=80',
      benefits: JSON.stringify(['Unmatched night-vision recording with Sony STARVIS 2', '24H Motion & impact detection while vehicle is parked', 'Low battery voltage cutoff prevents car battery drain']),
      processSteps: JSON.stringify(['Concealed A-pillar wiring', 'Fuse tap hardwiring for 24h parking', 'Camera angle calibration']),
      includedActivities: JSON.stringify(['Front 4K Dashcam', 'Rear Cam', 'Hardwire Kit', '64GB Endurance MicroSD']),
      excludedActivities: JSON.stringify([]),
      brands: JSON.stringify(['Viofo A129/A229', '70mai A810', 'DDPAI Z50']),
      popular: true,
      skillCategory: 'MODIFICATION',
      customerFacing: 'Crystal-clear 4K dashcam with concealed wiring and 24-hour parking surveillance.'
    }
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const s of servicesData) {
    const existing = await prisma.service.findFirst({
      where: { tenantId, name: s.name }
    });

    const serviceCode = `AS-SVC-${Math.floor(100 + Math.random() * 900)}`;

    if (existing) {
      await prisma.service.update({
        where: { id: existing.id },
        data: {
          category: s.category,
          description: s.description,
          durationHours: s.durationHours,
          basePrice: new Prisma.Decimal(s.basePrice),
          labourCost: new Prisma.Decimal(s.labourCost),
          gstRate: new Prisma.Decimal(s.gstRate),
          applicableType: s.applicableType,
          warrantyMonths: s.warrantyMonths,
          imageUrl: s.imageUrl,
          benefits: s.benefits,
          processSteps: s.processSteps,
          includedActivities: s.includedActivities,
          excludedActivities: s.excludedActivities,
          brands: s.brands,
          popular: s.popular || false,
          recommended: s.recommended || false,
          skillCategory: s.skillCategory,
          customerFacing: s.customerFacing,
          active: true
        }
      });
      updatedCount++;
    } else {
      await prisma.service.create({
        data: {
          tenantId,
          serviceCode,
          category: s.category,
          name: s.name,
          description: s.description,
          durationHours: s.durationHours,
          basePrice: new Prisma.Decimal(s.basePrice),
          labourCost: new Prisma.Decimal(s.labourCost),
          gstRate: new Prisma.Decimal(s.gstRate),
          applicableType: s.applicableType,
          warrantyMonths: s.warrantyMonths,
          imageUrl: s.imageUrl,
          benefits: s.benefits,
          processSteps: s.processSteps,
          includedActivities: s.includedActivities,
          excludedActivities: s.excludedActivities,
          brands: s.brands,
          popular: s.popular || false,
          recommended: s.recommended || false,
          skillCategory: s.skillCategory,
          customerFacing: s.customerFacing,
          active: true
        }
      });
      createdCount++;
    }
  }

  console.log(`[SeedServiceCatalogue] Finished! Created: ${createdCount}, Updated: ${updatedCount}`);
}

// Auto-run if executed directly
if (require.main === module) {
  seedServiceCatalogue()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
