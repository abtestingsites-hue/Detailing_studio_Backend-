export interface VehiclePanelMeta {
  code: string;
  name: string;
  category: 'CAR' | 'BIKE';
  defaultServiceName: string;
  meshNames: string[]; // Corresponding mesh names in GLB or Blueprint keys
}

export type AssetQualityTier =
  | 'A_MANUFACTURER_SPECIFIC_3D' // Genuine verified 3D geometry matching specific OEM vehicle
  | 'B_REALISTIC_GENERIC_3D'     // Stylized or proxy aerodynamic vehicle geometry (not OEM specific)
  | 'C_2D_SCHEMATIC'             // Certified 2D Architectural / Engineering Blueprint
  | 'D_ASSET_UNAVAILABLE';       // Asset unavailable pending ingestion

export type AssetStatus = 'VERIFIED_EXACT' | 'GENERIC_STUDIO' | 'UNSUPPORTED_PENDING_CAD';

export interface LicenseInfo {
  licenseType: string;
  commercialUsePermitted: boolean;
  author: string;
  source: string;
  restrictions?: string;
}

export interface GeometryVerification {
  isVerified: boolean;
  actualGeometryTitle: string;
  actualAuthor: string;
  notes: string;
}

export interface CameraConfig {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface VehicleAssetRecord {
  id: string; // Vehicle ID
  manufacturer: string;
  model: string;
  year: string; // Model year
  variant?: string;
  category: 'CAR' | 'BIKE'; // Vehicle category
  bodyType: 'SEDAN' | 'COUPE' | 'SUV' | 'SUPERSPORT' | 'CRUISER';
  glbAssetUrl: string; // Asset path
  previewImageUrl: string; // Thumbnail path
  assetClassification: AssetQualityTier; // Explicit Tier (A, B, C, D)
  licenseInfo: LicenseInfo; // Full license metadata
  geometryVerification: GeometryVerification; // Verification status & notes
  componentMapping: Record<string, string[]>; // Component mapping
  materialMapping: Record<string, any>; // Material overrides
  defaultCamera: CameraConfig; // Default camera configuration
  supportedPanels: string[];
  assetVersion: string;
  license: string;
  attribution: string;
  assetStatus: AssetStatus;
  statusDescription: string;
}

export const CAR_PANELS: VehiclePanelMeta[] = [
  { code: 'HOOD', name: 'Front Bonnet / Hood', category: 'CAR', defaultServiceName: 'Full TPU PPF Self-Healing', meshNames: ['HOOD', 'Hood', 'hood', 'SM_Hood', 'Meshesbody151Mtl'] },
  { code: 'FRONT_BUMPER', name: 'Front Bumper & Grille', category: 'CAR', defaultServiceName: 'Full TPU PPF Self-Healing', meshNames: ['FRONT_BUMPER', 'Front_Bumper', 'SM_FrontKit', 'Meshespiggrill1Mtl'] },
  { code: 'REAR_BUMPER', name: 'Rear Bumper & Diffuser', category: 'CAR', defaultServiceName: '10H Graphene Coating', meshNames: ['REAR_BUMPER', 'Rear_Bumper', 'SM_RearKit', 'Meshestail71Mtl'] },
  { code: 'ROOF', name: 'Roof Panel', category: 'CAR', defaultServiceName: 'High-Gloss Black PPF Wrap', meshNames: ['ROOF', 'Roof', 'SM_Base', 'Meshesbody151Mtl'] },
  { code: 'DOOR_FL', name: 'Front Left Door', category: 'CAR', defaultServiceName: '10H Ceramic Coating', meshNames: ['DOOR_FL', 'Door_FL', 'SM_Base'] },
  { code: 'DOOR_FR', name: 'Front Right Door', category: 'CAR', defaultServiceName: '10H Ceramic Coating', meshNames: ['DOOR_FR', 'Door_FR', 'SM_Base'] },
  { code: 'DOOR_RL', name: 'Rear Left Door', category: 'CAR', defaultServiceName: '3-Stage Paint Correction', meshNames: ['DOOR_RL', 'Door_RL', 'SM_Base'] },
  { code: 'DOOR_RR', name: 'Rear Right Door', category: 'CAR', defaultServiceName: '3-Stage Paint Correction', meshNames: ['DOOR_RR', 'Door_RR', 'SM_Base'] },
  { code: 'QUARTER_L', name: 'Left Quarter Panel', category: 'CAR', defaultServiceName: '10H Ceramic Coating', meshNames: ['QUARTER_L', 'Quarter_L', 'SM_Base'] },
  { code: 'QUARTER_R', name: 'Right Quarter Panel', category: 'CAR', defaultServiceName: '10H Ceramic Coating', meshNames: ['QUARTER_R', 'Quarter_R', 'SM_Base'] },
  { code: 'TRUNK', name: 'Trunk / Tailgate', category: 'CAR', defaultServiceName: 'Full TPU PPF Self-Healing', meshNames: ['TRUNK', 'Trunk', 'SM_Spoiler', 'Meshesbody151Mtl'] },
  { code: 'WHEELS', name: 'Forged Alloy Wheels (x4)', category: 'CAR', defaultServiceName: 'Heat-Resistant Wheel Ceramic Shield', meshNames: ['WHEELS_FL', 'WHEELS_FR', 'WHEELS_RL', 'WHEELS_RR', 'Wheel', 'Wheels', 'SM_Brake_FL', 'Meshesm8rim1Mtl'] },
  { code: 'WINDSHIELD', name: 'Windshield & Glass', category: 'CAR', defaultServiceName: 'Hydrophobic Ceramic Glass Shield', meshNames: ['WINDSHIELD', 'Windshield', 'Glass', 'MAT_Glass', 'Mesheswindows1Mtl'] }
];

export const BIKE_PANELS: VehiclePanelMeta[] = [
  { code: 'FUEL_TANK', name: 'Fuel Tank & Cover', category: 'BIKE', defaultServiceName: 'Self-Healing TPU Tank PPF', meshNames: ['FUEL_TANK', 'Fuel_Tank', 'tank'] },
  { code: 'FRONT_FAIRING', name: 'Front Fairing & Cowl', category: 'BIKE', defaultServiceName: '10H Ceramic Coating', meshNames: ['FRONT_FAIRING', 'Front_Fairing', 'fairing'] },
  { code: 'SIDE_FAIRINGS', name: 'Side Fairings & Shrouds', category: 'BIKE', defaultServiceName: 'Custom Livery Wrap & PPF', meshNames: ['SIDE_FAIRINGS', 'SIDE_FAIRINGS_R', 'Side_Fairing'] },
  { code: 'FRONT_MUDGUARD', name: 'Front Mudguard / Fender', category: 'BIKE', defaultServiceName: '10H Ceramic Coating', meshNames: ['FRONT_MUDGUARD', 'Front_Mudguard', 'fender'] },
  { code: 'REAR_MUDGUARD', name: 'Rear Mudguard / Hugger', category: 'BIKE', defaultServiceName: 'Ceramic Coating', meshNames: ['REAR_MUDGUARD', 'Rear_Mudguard'] },
  { code: 'TAIL_SECTION', name: 'Tail Section & Cowl', category: 'BIKE', defaultServiceName: '10H Graphene Coating', meshNames: ['TAIL_SECTION', 'Tail_Section', 'tail'] },
  { code: 'EXHAUST', name: 'Exhaust System', category: 'BIKE', defaultServiceName: 'High-Temp Metal Ceramic Polish', meshNames: ['EXHAUST', 'EXHAUST_L', 'Exhaust', 'muffler'] },
  { code: 'HEADLIGHT', name: 'Headlight Assembly', category: 'BIKE', defaultServiceName: 'Smoked PPF Protective Film', meshNames: ['HEADLIGHT', 'Headlight'] },
  { code: 'FRONT_WHEEL', name: 'Front Alloy Wheel', category: 'BIKE', defaultServiceName: 'Ceramic Rim Coating', meshNames: ['FRONT_WHEEL', 'Front_Wheel', 'wheel_f'] },
  { code: 'REAR_WHEEL', name: 'Rear Alloy Wheel', category: 'BIKE', defaultServiceName: 'Ceramic Rim Coating', meshNames: ['REAR_WHEEL', 'Rear_Wheel', 'wheel_r'] },
  { code: 'ENGINE_FRAME', name: 'Engine Bay & Chassis Frame', category: 'BIKE', defaultServiceName: 'Deep Steam Decontamination & Coat', meshNames: ['ENGINE_FRAME', 'Engine', 'Frame'] }
];

export const VEHICLE_ASSET_CATALOGUE: VehicleAssetRecord[] = [
  // --- 1. BMW 3 Series ---
  {
    id: 'car-bmw-3-series',
    manufacturer: 'BMW',
    model: '3 Series',
    year: '2024',
    variant: 'M340i xDrive',
    category: 'CAR',
    bodyType: 'SEDAN',
    glbAssetUrl: '/models/car_sedan.glb',
    previewImageUrl: '/images/vehicles/bmw-3.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'CC-BY-NC-SA-4.0',
      commercialUsePermitted: false,
      author: 'OUTPISTON (Sketchfab)',
      source: 'https://sketchfab.com/3d-models/2005-bmw-m3-gtr-need-for-speed-most-wanted-8cadca9be9724844b2d207ed521e8cdc',
      restrictions: 'Attribution, Non-Commercial, ShareAlike'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: '2005 BMW M3 GTR',
      actualAuthor: 'OUTPISTON',
      notes: 'Authentic BMW M-platform geometry (E46 coupe). Used as a realistic performance sedan proxy for client 3D inspection. Not an exact 2024 G20 M340i factory CAD.'
    },
    componentMapping: {
      HOOD: ['SM_Hood', 'SM_Hood_0000_001_MAT_Details_MAT_034'],
      FRONT_BUMPER: ['SM_FrontKit', 'SM_FrontKit_0000_001_MAT_Details_MAT_029'],
      REAR_BUMPER: ['SM_RearKit', 'SM_RearKit_0000_001_MAT_Details_MAT_043'],
      TRUNK: ['SM_Spoiler'],
      WHEELS: ['SM_Brake_FL', 'SM_Brake_FR', 'SM_Brake_RL', 'SM_Brake_RR', 'SM_Disk_L', 'SM_Disk_R'],
      WINDSHIELD: ['SM_Base_0000_001_SM_Base_0000_001_MAT_Details_MAT_027_m:MAT_Glass_013_0_10']
    },
    materialMapping: { paintColor: '#1b3f73', roughness: 0.18, metalness: 0.88, clearcoat: 1.0 },
    defaultCamera: { position: [-3.4, 1.85, 3.6], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'CC-BY-NC-SA-4.0 (OUTPISTON)',
    attribution: 'OUTPISTON (Sketchfab)',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: BMW M-Series coupe platform used as sport sedan reference'
  },

  // --- 2. Mercedes-Benz C-Class ---
  {
    id: 'car-mercedes-c-class',
    manufacturer: 'Mercedes-Benz',
    model: 'C-Class',
    year: '2024',
    variant: 'C300 AMG Line',
    category: 'CAR',
    bodyType: 'SEDAN',
    glbAssetUrl: '/models/car_sedan.glb',
    previewImageUrl: '/images/vehicles/merc-c.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'CC-BY-NC-SA-4.0',
      commercialUsePermitted: false,
      author: 'OUTPISTON (Sketchfab)',
      source: 'https://sketchfab.com/3d-models/2005-bmw-m3-gtr-need-for-speed-most-wanted-8cadca9be9724844b2d207ed521e8cdc',
      restrictions: 'Non-Commercial, Attribution, ShareAlike'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Executive Sedan 3D Proxy (BMW M3 Chassis)',
      actualAuthor: 'OUTPISTON',
      notes: 'Realistic executive sedan proxy body. Not an OEM Mercedes-Benz W206 CAD model.'
    },
    componentMapping: {
      HOOD: ['SM_Hood'],
      FRONT_BUMPER: ['SM_FrontKit'],
      DOOR_FL: ['SM_Base'],
      DOOR_FR: ['SM_Base'],
      WHEELS: ['SM_Brake_FL', 'SM_Brake_FR']
    },
    materialMapping: { paintColor: '#0d0f12', roughness: 0.15, metalness: 0.92, clearcoat: 1.0 },
    defaultCamera: { position: [-3.4, 1.85, 3.6], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'CC-BY-NC-SA-4.0 (Studio Proxy)',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Executive sedan aerodynamic reference'
  },

  // --- 3. Audi A4 ---
  {
    id: 'car-audi-a4',
    manufacturer: 'Audi',
    model: 'A4',
    year: '2023',
    variant: 'Technology 40 TFSI',
    category: 'CAR',
    bodyType: 'SEDAN',
    glbAssetUrl: '/models/car_sedan.glb',
    previewImageUrl: '/images/vehicles/audi-a4.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'CC-BY-NC-SA-4.0',
      commercialUsePermitted: false,
      author: 'OUTPISTON (Sketchfab)',
      source: 'https://sketchfab.com/3d-models/2005-bmw-m3-gtr-need-for-speed-most-wanted-8cadca9be9724844b2d207ed521e8cdc',
      restrictions: 'Non-Commercial, Attribution, ShareAlike'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Executive Sedan 3D Proxy (BMW M3 Chassis)',
      actualAuthor: 'OUTPISTON',
      notes: 'Realistic executive sedan proxy body. Not an OEM Audi B9.5 CAD model.'
    },
    componentMapping: {
      HOOD: ['SM_Hood'],
      FRONT_BUMPER: ['SM_FrontKit'],
      DOOR_FL: ['SM_Base'],
      WHEELS: ['SM_Brake_FL', 'SM_Brake_FR']
    },
    materialMapping: { paintColor: '#f1f5f9', roughness: 0.22, metalness: 0.75, clearcoat: 1.0 },
    defaultCamera: { position: [-3.4, 1.85, 3.6], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'CC-BY-NC-SA-4.0 (Studio Proxy)',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Executive sedan aerodynamic reference'
  },

  // --- 4. Toyota Fortuner ---
  {
    id: 'car-toyota-fortuner',
    manufacturer: 'Toyota',
    model: 'Fortuner',
    year: '2024',
    variant: 'Legender 4x4',
    category: 'CAR',
    bodyType: 'SUV',
    glbAssetUrl: '', // No 3D model; primitive boxes removed permanently
    previewImageUrl: '/images/vehicles/toyota-fortuner.jpg',
    assetClassification: 'C_2D_SCHEMATIC',
    licenseInfo: {
      licenseType: 'Proprietary Studio Engineering',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 CAD Lab',
      source: 'AutoStudio 360 Technical Engineering Schema',
      restrictions: 'Internal Studio Portal Only'
    },
    geometryVerification: {
      isVerified: false,
      actualGeometryTitle: 'OEM 3D CAD Unavailable',
      actualAuthor: 'N/A',
      notes: 'No acceptable commercial 3D CAD available. Primitive box mesh car_suv.glb permanently blacklisted and removed. Active client telemetry rendered via Certified 2D Architectural Blueprint.'
    },
    componentMapping: {
      HOOD: ['SVG_HOOD_POLYGON'],
      FRONT_BUMPER: ['SVG_FRONT_BUMPER_POLYGON'],
      ROOF: ['SVG_ROOF_POLYGON'],
      DOOR_FL: ['SVG_DOOR_FL_POLYGON'],
      WHEELS: ['SVG_WHEELS_CIRCLE']
    },
    materialMapping: {},
    defaultCamera: { position: [0, 0, 5], target: [0, 0, 0], fov: 45 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Studio Proprietary Blueprint',
    attribution: 'AutoStudio 360 Technical Engineering',
    assetStatus: 'UNSUPPORTED_PENDING_CAD',
    statusDescription: 'Class C: Certified 2D Architectural Schematic Blueprint Active (3D CAD Ingestion Queued)'
  },

  // --- 5. Hyundai Creta ---
  {
    id: 'car-hyundai-creta',
    manufacturer: 'Hyundai',
    model: 'Creta',
    year: '2024',
    variant: 'Knight Edition',
    category: 'CAR',
    bodyType: 'SUV',
    glbAssetUrl: '', // No 3D model
    previewImageUrl: '/images/vehicles/hyundai-creta.jpg',
    assetClassification: 'C_2D_SCHEMATIC',
    licenseInfo: {
      licenseType: 'Proprietary Studio Engineering',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 CAD Lab',
      source: 'AutoStudio 360 Technical Engineering Schema',
      restrictions: 'Internal Studio Portal Only'
    },
    geometryVerification: {
      isVerified: false,
      actualGeometryTitle: 'OEM 3D CAD Unavailable',
      actualAuthor: 'N/A',
      notes: 'No acceptable commercial 3D CAD available. Active client telemetry rendered via Certified 2D Architectural Blueprint.'
    },
    componentMapping: {
      HOOD: ['SVG_HOOD_POLYGON'],
      FRONT_BUMPER: ['SVG_FRONT_BUMPER_POLYGON'],
      ROOF: ['SVG_ROOF_POLYGON'],
      DOOR_FL: ['SVG_DOOR_FL_POLYGON'],
      WHEELS: ['SVG_WHEELS_CIRCLE']
    },
    materialMapping: {},
    defaultCamera: { position: [0, 0, 5], target: [0, 0, 0], fov: 45 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Studio Proprietary Blueprint',
    attribution: 'AutoStudio 360 Technical Engineering',
    assetStatus: 'UNSUPPORTED_PENDING_CAD',
    statusDescription: 'Class C: Certified 2D Architectural Schematic Blueprint Active (3D CAD Ingestion Queued)'
  },

  // --- 6. Porsche 911 ---
  {
    id: 'car-porsche-911',
    manufacturer: 'Porsche',
    model: '911',
    year: '2024',
    variant: 'GT3 RS',
    category: 'CAR',
    bodyType: 'COUPE',
    glbAssetUrl: '/models/car_coupe.glb',
    previewImageUrl: '/images/vehicles/porsche-911.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'CC-BY-4.0',
      commercialUsePermitted: true,
      author: 'SRT Performance (Sketchfab)',
      source: 'https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b',
      restrictions: 'Attribution required'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'BMW M4 Competition M Package',
      actualAuthor: 'SRT Performance',
      notes: 'High-polygon modern performance coupe geometry (BMW M4) used as a high-fidelity coupe proxy. Note: It is not a verified 992 GT3 RS factory CAD model.'
    },
    componentMapping: {
      FRONT_BUMPER: ['Object_4', 'Meshespiggrill1Mtl'],
      HOOD: ['Object_19', 'Meshesbody151Mtl'],
      WINDSHIELD: ['Object_21', 'Mesheswindows1Mtl'],
      WHEELS: ['Object_28', 'Object_29', 'Meshesm8rim1Mtl', 'Caliper1Mtl']
    },
    materialMapping: { paintColor: '#c5221f', roughness: 0.16, metalness: 0.86, clearcoat: 1.0 },
    defaultCamera: { position: [-3.4, 1.85, 3.6], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: CAR_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'CC-BY-4.0 (SRT Performance)',
    attribution: 'SRT Performance (Sketchfab)',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Modern performance sports coupe geometry'
  },

  // --- 7. Kawasaki Ninja 650 ---
  {
    id: 'bike-kawasaki-ninja-650',
    manufacturer: 'Kawasaki',
    model: 'Ninja 650',
    year: '2024',
    variant: 'KRT Edition',
    category: 'BIKE',
    bodyType: 'SUPERSPORT',
    glbAssetUrl: '/models/bike_supersport.glb',
    previewImageUrl: '/images/vehicles/ninja-650.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Track Supersport Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic aerodynamic supersport motorcycle proxy (47 KB). Not an OEM Kawasaki Ninja CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank', 'tank'],
      FRONT_FAIRING: ['fairing', 'visor'],
      EXHAUST: ['exhaust', 'muffler'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#16a34a', roughness: 0.25, metalness: 0.7 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Track supersport aerodynamic reference'
  },

  // --- 8. Royal Enfield Continental GT 650 ---
  {
    id: 'bike-re-continental-gt',
    manufacturer: 'Royal Enfield',
    model: 'Continental GT 650',
    year: '2024',
    variant: 'Mr Clean Chrome',
    category: 'BIKE',
    bodyType: 'CRUISER',
    glbAssetUrl: '/models/bike_classic.glb',
    previewImageUrl: '/images/vehicles/continental-gt.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Classic Roadster Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic twin-cylinder roadster motorcycle proxy (48 KB). Not an OEM Royal Enfield CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank'],
      ENGINE_FRAME: ['engine', 'frame'],
      EXHAUST: ['exhaust'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#e2e8f0', roughness: 0.05, metalness: 0.98 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Classic roadster reference geometry'
  },

  // --- 9. BMW S 1000 RR ---
  {
    id: 'bike-bmw-s1000rr',
    manufacturer: 'BMW',
    model: 'S 1000 RR',
    year: '2024',
    variant: 'M Package',
    category: 'BIKE',
    bodyType: 'SUPERSPORT',
    glbAssetUrl: '/models/bike_supersport.glb',
    previewImageUrl: '/images/vehicles/bmw-s1000rr.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Track Supersport Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic track supersport motorcycle proxy. Not an OEM BMW Motorrad CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank'],
      FRONT_FAIRING: ['fairing'],
      EXHAUST: ['exhaust'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#f8fafc', roughness: 0.2, metalness: 0.85 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Track supersport aerodynamic reference'
  },

  // --- 10. KTM Duke 390 ---
  {
    id: 'bike-ktm-duke-390',
    manufacturer: 'KTM',
    model: 'Duke 390',
    year: '2024',
    variant: 'Electronic Orange Gen-3',
    category: 'BIKE',
    bodyType: 'CRUISER',
    glbAssetUrl: '/models/bike_classic.glb',
    previewImageUrl: '/images/vehicles/ktm-duke.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Streetfighter Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic streetfighter/roadster proxy. Not an OEM KTM CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank'],
      ENGINE_FRAME: ['engine', 'frame'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#ea580c', roughness: 0.28, metalness: 0.72 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Streetfighter naked chassis reference'
  },

  // --- 11. Yamaha YZF R15 V4 ---
  {
    id: 'bike-yamaha-r15',
    manufacturer: 'Yamaha',
    model: 'YZF R15 V4',
    year: '2024',
    variant: 'Racing Blue M',
    category: 'BIKE',
    bodyType: 'SUPERSPORT',
    glbAssetUrl: '/models/bike_supersport.glb',
    previewImageUrl: '/images/vehicles/yamaha-r15.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Track Supersport Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic aerodynamic supersport proxy. Not an OEM Yamaha CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank'],
      FRONT_FAIRING: ['fairing'],
      EXHAUST: ['exhaust'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#2563eb', roughness: 0.18, metalness: 0.8 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Track supersport aerodynamic reference'
  },

  // --- 12. Royal Enfield Classic 350 ---
  {
    id: 'bike-re-classic-350',
    manufacturer: 'Royal Enfield',
    model: 'Classic 350',
    year: '2024',
    variant: 'Stealth Black Dual-Channel ABS',
    category: 'BIKE',
    bodyType: 'CRUISER',
    glbAssetUrl: '/models/bike_classic.glb',
    previewImageUrl: '/images/vehicles/re-classic.jpg',
    assetClassification: 'B_REALISTIC_GENERIC_3D',
    licenseInfo: {
      licenseType: 'AutoStudio 360 Studio Asset',
      commercialUsePermitted: true,
      author: 'AutoStudio 360 3D Modeling Unit',
      source: 'Internal Studio Asset Library',
      restrictions: 'None'
    },
    geometryVerification: {
      isVerified: true,
      actualGeometryTitle: 'Generic Classic Roadster Motorcycle',
      actualAuthor: 'AutoStudio 360',
      notes: 'Generic classic motorcycle proxy. Not an OEM Royal Enfield CAD model.'
    },
    componentMapping: {
      FUEL_TANK: ['fuel_tank'],
      ENGINE_FRAME: ['engine', 'frame'],
      EXHAUST: ['exhaust'],
      FRONT_WHEEL: ['front_wheel']
    },
    materialMapping: { paintColor: '#1c1917', roughness: 0.45, metalness: 0.55 },
    defaultCamera: { position: [-2.2, 1.35, 2.3], target: [0, 0.4, 0], fov: 42 },
    supportedPanels: BIKE_PANELS.map(p => p.code),
    assetVersion: '2.1.0',
    license: 'Royalty-Free Studio Asset',
    attribution: 'AutoStudio 360 Studio 3D Lab',
    assetStatus: 'GENERIC_STUDIO',
    statusDescription: 'Realistic generic 3D proxy: Classic heritage motorcycle reference'
  }
];

export function createUnregisteredAssetRecord(
  category: 'CAR' | 'BIKE',
  brand?: string,
  model?: string
): VehicleAssetRecord {
  const manufacturer = brand || 'Studio';
  const modelName = model || 'Vehicle';
  return {
    id: `unregistered-${category.toLowerCase()}-${manufacturer.toLowerCase()}-${modelName.toLowerCase()}`.replace(/\s+/g, '-'),
    manufacturer,
    model: modelName,
    year: new Date().getFullYear().toString(),
    category,
    bodyType: category === 'BIKE' ? 'SUPERSPORT' : 'SEDAN',
    glbAssetUrl: '',
    previewImageUrl: '',
    assetClassification: 'D_ASSET_UNAVAILABLE',
    licenseInfo: {
      licenseType: 'Pending Registration',
      commercialUsePermitted: true,
      author: 'Studio Intake',
      source: 'Direct Intake',
    },
    geometryVerification: {
      isVerified: false,
      actualGeometryTitle: 'Asset Pending Ingestion',
      actualAuthor: 'N/A',
      notes: `Vehicle visual asset ingestion pending for ${manufacturer} ${modelName}. Telemetry actively tracked.`
    },
    componentMapping: {},
    materialMapping: {},
    defaultCamera: { position: [0, 0, 5], target: [0, 0, 0], fov: 45 },
    supportedPanels: (category === 'BIKE' ? BIKE_PANELS : CAR_PANELS).map(p => p.code),
    assetVersion: '1.0.0',
    license: 'Pending Ingestion',
    attribution: 'AutoStudio 360 CAD Lab',
    assetStatus: 'UNSUPPORTED_PENDING_CAD',
    statusDescription: `Tier D: Visual CAD/Blueprint ingestion pending for ${manufacturer} ${modelName}. Active detailing tracked via panel telemetry.`
  };
}

export function resolveVehicleAsset(type?: string, brand?: string, model?: string): {
  asset: VehicleAssetRecord;
  isExactMatch: boolean;
} {
  const normType = (type || 'CAR').toUpperCase();
  const normBrand = (brand || '').toLowerCase().trim();
  const normModel = (model || '').toLowerCase().trim();

  // Exact ID / brand + model lookup
  for (const record of VEHICLE_ASSET_CATALOGUE) {
    const rBrand = record.manufacturer.toLowerCase();
    const rModel = record.model.toLowerCase();
    if (
      (normBrand && rBrand.includes(normBrand)) ||
      (normBrand && normBrand.includes(rBrand))
    ) {
      if (
        (normModel && rModel.includes(normModel)) ||
        (normModel && normModel.includes(rModel))
      ) {
        return { asset: record, isExactMatch: true };
      }
    }
  }

  // If brand and model were supplied but not in catalogue, create a clean Tier D record
  if (normBrand && normModel) {
    return {
      asset: createUnregisteredAssetRecord(normType === 'BIKE' ? 'BIKE' : 'CAR', brand, model),
      isExactMatch: false,
    };
  }

  // Fallback by category
  const fallback = VEHICLE_ASSET_CATALOGUE.find((v) => v.category === (normType === 'BIKE' ? 'BIKE' : 'CAR'));
  return {
    asset: fallback || VEHICLE_ASSET_CATALOGUE[0],
    isExactMatch: false,
  };
}
