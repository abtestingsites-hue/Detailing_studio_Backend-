import os
import shutil
import json

scratch_base = r'C:/Users/Victus/.gemini/antigravity/brain/c22c0aa8-5ac2-4df3-b9b3-70ec640be3c1/scratch/extracted_zips'
backend_uploads = r'd:/detailing_studio/backend/uploads/products'
frontend_public = r'd:/detailing_studio/frontend/public/products'

os.makedirs(backend_uploads, exist_ok=True)
os.makedirs(frontend_public, exist_ok=True)

# 108 products mapping
products_data = [
    # 1. WASHING PRODUCTS (9)
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 200945.png',
        'clean_name': 'bigboyz_snow_foam_5l.png',
        'sku': 'WSH-BBD-SNOW-5L',
        'name': 'BigBoyz Snow Storm Car Wash Foam Shampoo (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1100, 'sellingPrice': 1850, 'wholesalePrice': 1400,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 45
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201627.png',
        'clean_name': 'bigboyz_offroad_shampoo_5l.png',
        'sku': 'WSH-BBD-OFFRD-5L',
        'name': 'BigBoyz Off-Road Heavy Duty Mud Shampoo (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1200, 'sellingPrice': 1950, 'wholesalePrice': 1450,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 30
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201649.png',
        'clean_name': 'bigboyz_pvlr_5l.png',
        'sku': 'WSH-BBD-PVLR-5L',
        'name': 'BigBoyz PVLR Plastic Vinyl Leather Restorer (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1500, 'sellingPrice': 2450, 'wholesalePrice': 1850,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 25
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201701.png',
        'clean_name': 'bigboyz_upholstery_cleaner_5l.png',
        'sku': 'WSH-BBD-UPHOL-5L',
        'name': 'BigBoyz Interior Fabric & Upholstery Cleaner (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1050, 'sellingPrice': 1750, 'wholesalePrice': 1300,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 35
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201714.png',
        'clean_name': 'bigboyz_window_cleaner_5l.png',
        'sku': 'WSH-BBD-WIN-5L',
        'name': 'BigBoyz No-Streak Automotive Window Glass Cleaner (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 950, 'sellingPrice': 1600, 'wholesalePrice': 1200,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 40
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201726.png',
        'clean_name': 'bigboyz_super_degreaser_5l.png',
        'sku': 'WSH-BBD-DEGR-5L',
        'name': 'BigBoyz Super Degreaser pH Neutral Engine Cleaner (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1250, 'sellingPrice': 1999, 'wholesalePrice': 1480,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 50
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201735.png',
        'clean_name': 'bigboyz_tyre_brightner_5l.png',
        'sku': 'WSH-BBD-TYRE-5L',
        'name': 'BigBoyz Tyre Brightner High-Gloss Dressing (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1350, 'sellingPrice': 2200, 'wholesalePrice': 1650,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 30
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201744.png',
        'clean_name': 'bigboyz_dashboard_delight_5l.png',
        'sku': 'WSH-BBD-DASH-5L',
        'name': 'BigBoyz Dashboard Delight Matte Finish Protectant (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1400, 'sellingPrice': 2300, 'wholesalePrice': 1750,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 30
    },
    {
        'folder': 'washing_products',
        'file': 'Screenshot 2026-11-30 201754.png',
        'clean_name': 'bigboyz_wash_wax_5l.png',
        'sku': 'WSH-BBD-WAX-5L',
        'name': 'BigBoyz Wash & Wax Hydrophobic Gloss Shampoo (5L)',
        'category': 'Washing & Enrichment Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1300, 'sellingPrice': 2100, 'wholesalePrice': 1580,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 35
    },

    # 2. AEROSOLS PRODUCTS (15)
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202042.png',
        'clean_name': 'aerosol_plastic_rubber_care_500ml.png',
        'sku': 'AER-BBD-PLAST-500',
        'name': 'BigBoyz Plastic & Rubber Care Aerosol (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 280, 'sellingPrice': 550, 'wholesalePrice': 400,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 60
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202052.png',
        'clean_name': 'aerosol_engine_coating_500ml.png',
        'sku': 'AER-BBD-ENG-500',
        'name': 'BigBoyz Engine Bay Protective Lacquer Coating (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 320, 'sellingPrice': 620, 'wholesalePrice': 450,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 50
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202101.png',
        'clean_name': 'aerosol_herbal_rat_repellent_500ml.png',
        'sku': 'AER-BBD-RAT-500',
        'name': 'BigBoyz Herbal Engine Rat Repellent Spray (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 300, 'sellingPrice': 590, 'wholesalePrice': 420,
        'gstRate': 18, 'hsnCode': '3808', 'stockQuantity': 75
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202108.png',
        'clean_name': 'aerosol_chain_lube_500ml.png',
        'sku': 'AER-BBD-CHAIN-500',
        'name': 'BigBoyz High-Viscosity Racing Chain Lube (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 260, 'sellingPrice': 520, 'wholesalePrice': 380,
        'gstRate': 18, 'hsnCode': '3403', 'stockQuantity': 40
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202116.png',
        'clean_name': 'aerosol_derust_500ml.png',
        'sku': 'AER-BBD-RUST-500',
        'name': 'BigBoyz De-Rust Penetrating Lubricant Spray (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 250, 'sellingPrice': 490, 'wholesalePrice': 350,
        'gstRate': 18, 'hsnCode': '3403', 'stockQuantity': 50
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202128.png',
        'clean_name': 'aerosol_upholstery_cleaner_450ml.png',
        'sku': 'AER-BBD-UPHOL-450',
        'name': 'BigBoyz Dry Foam Upholstery Cleaner Spray (450ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 270, 'sellingPrice': 540, 'wholesalePrice': 390,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 45
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202138.png',
        'clean_name': 'aerosol_ac_disinfection_450ml.png',
        'sku': 'AER-BBD-AC-450',
        'name': 'BigBoyz Premium AC Sanitizer & Disinfection Bomb (450ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 310, 'sellingPrice': 650, 'wholesalePrice': 460,
        'gstRate': 18, 'hsnCode': '3808', 'stockQuantity': 55
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202144.png',
        'clean_name': 'aerosol_titanium_underbody_coating_1l.png',
        'sku': 'AER-BBD-UNDR-1L',
        'name': 'BigBoyz Titanium Anti-Rust Underbody Coating (1 Litre)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 450, 'sellingPrice': 890, 'wholesalePrice': 650,
        'gstRate': 18, 'hsnCode': '3208', 'stockQuantity': 60
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202153.png',
        'clean_name': 'aerosol_silencer_coating_silver_500ml.png',
        'sku': 'AER-BBD-SILV-500',
        'name': 'BigBoyz Heat Resistant Silencer Coating Silver (500ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 380, 'sellingPrice': 750, 'wholesalePrice': 550,
        'gstRate': 18, 'hsnCode': '3208', 'stockQuantity': 40
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202202.png',
        'clean_name': 'aerosol_perfume_cool_water_200ml.png',
        'sku': 'AER-BBD-PRF-CW',
        'name': 'BigBoyz Cabin Air Perfume - Cool Water (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 160, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 80
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202209.png',
        'clean_name': 'aerosol_perfume_lemon_200ml.png',
        'sku': 'AER-BBD-PRF-LMN',
        'name': 'BigBoyz Cabin Air Perfume - Lemon Zest (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 160, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 80
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202216.png',
        'clean_name': 'aerosol_perfume_forever_200ml.png',
        'sku': 'AER-BBD-PRF-FOR',
        'name': 'BigBoyz Cabin Air Perfume - Forever Rose (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 160, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 80
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202222.png',
        'clean_name': 'aerosol_perfume_lervia_200ml.png',
        'sku': 'AER-BBD-PRF-LER',
        'name': 'BigBoyz Cabin Air Perfume - Lervia Exotic (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 160, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 80
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202229.png',
        'clean_name': 'aerosol_perfume_cologn_200ml.png',
        'sku': 'AER-BBD-PRF-COL',
        'name': 'BigBoyz Cabin Air Perfume - Cologne Fresh (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 160, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 80
    },
    {
        'folder': 'aerosols_products',
        'file': 'Screenshot 2026-11-30 202236.png',
        'clean_name': 'aerosol_odour_eliminator_200ml.png',
        'sku': 'AER-BBD-ODOUR-200',
        'name': 'BigBoyz Smoke & Pet Odour Eliminator Spray (200ml)',
        'category': 'Aerosol Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 175, 'sellingPrice': 380, 'wholesalePrice': 260,
        'gstRate': 18, 'hsnCode': '3307', 'stockQuantity': 70
    },

    # 3. BRUSHES (15)
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204404.png',
        'clean_name': 'brush_tyre_scrub.png',
        'sku': 'BRS-TYRE-01',
        'name': 'Heavy Duty Ergonomic Tyre Cleaning Scrub Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 150, 'sellingPrice': 350, 'wholesalePrice': 240,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 40
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204412.png',
        'clean_name': 'brush_alloy_wheel.png',
        'sku': 'BRS-ALLOY-02',
        'name': 'Curved Barrel Alloy Wheel Cleaning Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 180, 'sellingPrice': 420, 'wholesalePrice': 290,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 35
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204416.png',
        'clean_name': 'brush_lug_nut.png',
        'sku': 'BRS-LUG-03',
        'name': 'T-Grip Dedicated Lug Nut Cavity Cleaning Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 120, 'sellingPrice': 290, 'wholesalePrice': 190,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 50
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204422.png',
        'clean_name': 'brush_mini_interior.png',
        'sku': 'BRS-INT-MINI-04',
        'name': 'Compact Stamped Mini Interior Dusting Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 90, 'sellingPrice': 220, 'wholesalePrice': 150,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 60
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204429.png',
        'clean_name': 'brush_set_of_2.png',
        'sku': 'BRS-SET2-RED-05',
        'name': 'Dual-End Detailing Brush Set (Pack of 2)',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 190, 'sellingPrice': 450, 'wholesalePrice': 320,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 45
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204434.png',
        'clean_name': 'brush_slide_curve.png',
        'sku': 'BRS-SLIDE-CRV-06',
        'name': 'Slide Curve Ergonomic Console Brush (Pair)',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 210, 'sellingPrice': 490, 'wholesalePrice': 340,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 40
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204440.png',
        'clean_name': 'brush_long_handle_wooden.png',
        'sku': 'BRS-WOOD-LONG-07',
        'name': 'Natural Boar Hair Long Handle Wooden Detailing Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 230, 'sellingPrice': 550, 'wholesalePrice': 380,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 30
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204449.png',
        'clean_name': 'brush_set_of_3_premium.png',
        'sku': 'BRS-SET3-PREM-08',
        'name': 'Pro Detailing Ultra-Soft Brush Set (Pack of 3)',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 320, 'sellingPrice': 750, 'wholesalePrice': 520,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 50
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204454.png',
        'clean_name': 'brush_set_of_5_black.png',
        'sku': 'BRS-SET5-BLK-09',
        'name': 'Precision Auto Detailing Brush Kit (Pack of 5)',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 420, 'sellingPrice': 990, 'wholesalePrice': 690,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 40
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204500.png',
        'clean_name': 'brush_round_ball_duster.png',
        'sku': 'BRS-ROUND-BALL-10',
        'name': 'Electrostatic Mushroom Round Ball AC Vent Duster',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 160, 'sellingPrice': 380, 'wholesalePrice': 260,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 50
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204505.png',
        'clean_name': 'brush_deep_cleaning_blue.png',
        'sku': 'BRS-DEEP-BLU-11',
        'name': 'Deep Cleaning Contoured Fender & Wheel Arch Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 190, 'sellingPrice': 450, 'wholesalePrice': 310,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 35
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204512.png',
        'clean_name': 'brush_tyre_sponge_applicator.png',
        'sku': 'BRS-TYRE-SPONGE-12',
        'name': 'Contoured Tyre Shine Dressing Sponge Applicator with Grip',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 95, 'sellingPrice': 240, 'wholesalePrice': 160,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 70
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204518.png',
        'clean_name': 'brush_wheel_woolies_set.png',
        'sku': 'BRS-WOOLIES-SET-13',
        'name': 'Microfiber Non-Scratch Wheel Woolies (Set of 3)',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 550, 'sellingPrice': 1290, 'wholesalePrice': 890,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 25
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204525.png',
        'clean_name': 'brush_carpet_mat_scrub.png',
        'sku': 'BRS-MAT-SCRUB-14',
        'name': 'Heavy Duty Ribbed Floor Mat & Carpet Scrub Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 140, 'sellingPrice': 340, 'wholesalePrice': 230,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 45
    },
    {
        'folder': 'brush',
        'file': 'Screenshot 2026-11-30 204531.png',
        'clean_name': 'brush_premium_yellow_upholstery.png',
        'sku': 'BRS-UPHOL-YEL-15',
        'name': 'Premium Yellow Horsehair Soft Leather & Fabric Brush',
        'category': 'Brushes',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 175, 'sellingPrice': 420, 'wholesalePrice': 280,
        'gstRate': 18, 'hsnCode': '9603', 'stockQuantity': 40
    },

    # 4. COATINGS (6)
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203042.png',
        'clean_name': 'coating_ceramic_9h_pro_50ml.png',
        'sku': 'COT-CER-9H-50',
        'name': 'Ceramic Coating 9H Pro 2-Year Paint Protection (50ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 1400, 'sellingPrice': 3499, 'wholesalePrice': 2400,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203049.png',
        'clean_name': 'coating_graphene_10h_50ml.png',
        'sku': 'COT-GR-10H-50',
        'name': '10H Graphene Coating 5-Year High-Slip System (50ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 2100, 'sellingPrice': 4999, 'wholesalePrice': 3500,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 25
    },
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203056.png',
        'clean_name': 'coating_marine_graphene_10h_100ml.png',
        'sku': 'COT-MAR-10H-100',
        'name': '10H Marine Graphene Heavy Anti-Fouling Coating (100ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 3200, 'sellingPrice': 6999, 'wholesalePrice': 4900,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 15
    },
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203108.png',
        'clean_name': 'coating_diamond_graphene_10h_50ml.png',
        'sku': 'COT-DIA-10H-50',
        'name': '10H Diamond Graphene 10-Year Armor Shield Kit (50ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 3800, 'sellingPrice': 8500, 'wholesalePrice': 5900,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 20
    },
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203114.png',
        'clean_name': 'coating_obsidian_lifetime_50ml.png',
        'sku': 'COT-OBS-LIFE-50',
        'name': 'Obsidian Lifetime Molecular Matrix Graphene Hard Coat (50ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 4500, 'sellingPrice': 11500, 'wholesalePrice': 7800,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 15
    },
    {
        'folder': 'coatings',
        'file': 'Screenshot 2026-11-30 203124.png',
        'clean_name': 'coating_black_dress_pro_50ml.png',
        'sku': 'COT-BLK-DRS-50',
        'name': 'Black Dress Pro Permanent Trim & Plastic Restoration (50ml)',
        'category': 'Ceramic Coatings',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 950, 'sellingPrice': 2250, 'wholesalePrice': 1550,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },

    # 5. PPF (6)
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204631.png',
        'clean_name': 'ppf_rodim_r_star.png',
        'sku': 'PPF-ROD-R-STAR',
        'name': 'Rodim R-Star Ultra Self-Healing TPU Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 42000, 'sellingPrice': 82000, 'wholesalePrice': 62000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 8
    },
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204638.png',
        'clean_name': 'ppf_rodim_r1.png',
        'sku': 'PPF-ROD-R1',
        'name': 'Rodim R1 Optical Clear Gloss TPU Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 38000, 'sellingPrice': 72000, 'wholesalePrice': 55000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 10
    },
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204647.png',
        'clean_name': 'ppf_rodim_r2.png',
        'sku': 'PPF-ROD-R2',
        'name': 'Rodim R2 Premium Hydrophobic Gloss TPU Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 45000, 'sellingPrice': 88000, 'wholesalePrice': 66000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 6
    },
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204652.png',
        'clean_name': 'ppf_rodim_r2_matt.png',
        'sku': 'PPF-ROD-R2-MATT',
        'name': 'Rodim R2 Satin Matte Finish TPU Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 48000, 'sellingPrice': 94000, 'wholesalePrice': 70000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 5
    },
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204658.png',
        'clean_name': 'ppf_rodim_r3_pro.png',
        'sku': 'PPF-ROD-R3-PRO',
        'name': 'Rodim R3 Pro 215µm Extreme Impact TPU Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 52000, 'sellingPrice': 105000, 'wholesalePrice': 78000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 4
    },
    {
        'folder': 'PPF',
        'file': 'Screenshot 2026-11-30 204705.png',
        'clean_name': 'ppf_rodim_r_plus_black.png',
        'sku': 'PPF-ROD-R-BLK',
        'name': 'Rodim R+ Piano Black High-Gloss TPU Roof Film (15m x 1.52m)',
        'category': 'PPF (Paint Protection Film)',
        'brand': 'Rodim',
        'unit': 'Roll',
        'purchasePrice': 44000, 'sellingPrice': 86000, 'wholesalePrice': 64000,
        'gstRate': 18, 'hsnCode': '3919', 'stockQuantity': 6
    },

    # 6. DECONTAMINATION PRODUCTS (6)
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202520.png',
        'clean_name': 'decon_water_spot_remover_5l.png',
        'sku': 'DEC-WTR-5L',
        'name': 'BigBoyz Mineral Scale & Water Spot Remover (5L)',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1400, 'sellingPrice': 2400, 'wholesalePrice': 1800,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 30
    },
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202528.png',
        'clean_name': 'decon_tar_bug_remover_5l.png',
        'sku': 'DEC-TAR-5L',
        'name': 'BigBoyz Heavy Tar, Asphalt & Bug Remover (5L)',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1500, 'sellingPrice': 2600, 'wholesalePrice': 1950,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 25
    },
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202534.png',
        'clean_name': 'decon_d76_iron_fallout_1l.png',
        'sku': 'DEC-IRON-D76-1L',
        'name': 'D76 Color Changing Iron Fallout & Brake Dust Remover (1L)',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 450, 'sellingPrice': 890, 'wholesalePrice': 650,
        'gstRate': 18, 'hsnCode': '3402', 'stockQuantity': 50
    },
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202541.png',
        'clean_name': 'decon_zero_residue_ipa_panel_wipe_5l.png',
        'sku': 'DEC-IPA-5L',
        'name': 'Zero Residue Professional IPA Surface Prep Panel Wipe (5L)',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1100, 'sellingPrice': 1950, 'wholesalePrice': 1450,
        'gstRate': 18, 'hsnCode': '3814', 'stockQuantity': 40
    },
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202547.png',
        'clean_name': 'decon_clay_mitt.png',
        'sku': 'DEC-CLAY-MITT',
        'name': 'Re-usable Polymer Clay Surface Decontamination Mitt',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 320, 'sellingPrice': 690, 'wholesalePrice': 480,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 35
    },
    {
        'folder': 'decontamination_products',
        'file': 'Screenshot 2026-11-30 202554.png',
        'clean_name': 'decon_clay_bar.png',
        'sku': 'DEC-CLAY-BAR-SET',
        'name': 'Fine Grade Detailing Clay Bar Twin Pack (100g x 2)',
        'category': 'Decontamination Products',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 280, 'sellingPrice': 590, 'wholesalePrice': 410,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 45
    },

    # 7. POLISHING COMPOUNDS (4)
    {
        'folder': 'polishing_compounds',
        'file': 'Screenshot 2026-11-30 202407.png',
        'clean_name': 'compound_heavy_cut_1l.png',
        'sku': 'POL-HEAVY-1L',
        'name': 'BigBoyz Heavy Cut Compound Fast Grinding Paste (1L)',
        'category': 'Polishing Compounds',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 1300, 'sellingPrice': 2400, 'wholesalePrice': 1750,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },
    {
        'folder': 'polishing_compounds',
        'file': 'Screenshot 2026-11-30 202413.png',
        'clean_name': 'compound_extreme_cut_1l.png',
        'sku': 'POL-EXTREME-1L',
        'name': 'BigBoyz Extreme Cut Compound P1200 Sanding Scratch (1L)',
        'category': 'Polishing Compounds',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 1400, 'sellingPrice': 2600, 'wholesalePrice': 1900,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 25
    },
    {
        'folder': 'polishing_compounds',
        'file': 'Screenshot 2026-11-30 202420.png',
        'clean_name': 'compound_swirl_eraser_1l.png',
        'sku': 'POL-SWIRL-1L',
        'name': 'BigBoyz Swirl Eraser Medium One-Step Polish (1L)',
        'category': 'Polishing Compounds',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 1250, 'sellingPrice': 2300, 'wholesalePrice': 1700,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 35
    },
    {
        'folder': 'polishing_compounds',
        'file': 'Screenshot 2026-11-30 202426.png',
        'clean_name': 'compound_extreme_shine_1l.png',
        'sku': 'POL-SHINE-1L',
        'name': 'BigBoyz Extreme Shine Hologram-Free High Gloss Finish (1L)',
        'category': 'Polishing Compounds',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 1350, 'sellingPrice': 2500, 'wholesalePrice': 1800,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },

    # 8. SPRAY TRIGGERS & ACCESSORIES (5)
    {
        'folder': 'spray_triggers',
        'file': 'Screenshot 2026-11-30 202844.png',
        'clean_name': 'trigger_super_foamer.png',
        'sku': 'TRG-SUPER-FOAM',
        'name': 'Super Foamer Handheld Pressure Pump Sprayer (1.5L)',
        'category': 'Detailing Accessories',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 650, 'sellingPrice': 1390, 'wholesalePrice': 950,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 25
    },
    {
        'folder': 'spray_triggers',
        'file': 'Screenshot 2026-11-30 202850.png',
        'clean_name': 'trigger_foam_lance.png',
        'sku': 'TRG-FOAM-LANCE',
        'name': 'Professional Heavy Brass Pressure Washer Snow Foam Cannon',
        'category': 'Detailing Accessories',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 850, 'sellingPrice': 1790, 'wholesalePrice': 1250,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 30
    },
    {
        'folder': 'spray_triggers',
        'file': 'Screenshot 2026-11-30 202901.png',
        'clean_name': 'trigger_spray_bottle.png',
        'sku': 'TRG-BOTTLE-1L',
        'name': 'Heavy Duty HDPE Chemical Dilution Bottle with Measurement (1L)',
        'category': 'Detailing Accessories',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 110, 'sellingPrice': 250, 'wholesalePrice': 170,
        'gstRate': 18, 'hsnCode': '3923', 'stockQuantity': 80
    },
    {
        'folder': 'spray_triggers',
        'file': 'Screenshot 2026-11-30 202907.png',
        'clean_name': 'trigger_pneumatic_lance.png',
        'sku': 'TRG-PNEU-LANCE',
        'name': 'Pneumatic Deep Tornado Dry Blow & Pulse Cleaning Gun',
        'category': 'Detailing Accessories',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 1200, 'sellingPrice': 2490, 'wholesalePrice': 1750,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 20
    },
    {
        'folder': 'spray_triggers',
        'file': 'Screenshot 2026-11-30 202918.png',
        'clean_name': 'trigger_brazz_tips_set.png',
        'sku': 'TRG-TIPS-4SET',
        'name': 'Multi-Color Chemical Resistant Spray Triggers (Pack of 4)',
        'category': 'Detailing Accessories',
        'brand': 'BigBoyz',
        'unit': 'Kit',
        'purchasePrice': 220, 'sellingPrice': 490, 'wholesalePrice': 340,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 50
    },

    # 9. WAX & CERAMIC BOOSTERS (6)
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202711.png',
        'clean_name': 'wax_super_finish_1l.png',
        'sku': 'WAX-FINISH-1L',
        'name': 'Super Finish Wet-Look Pure Carnauba Cream Wax (1L)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 950, 'sellingPrice': 1890, 'wholesalePrice': 1350,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202718.png',
        'clean_name': 'wax_fusso_coat_lite_250g.png',
        'sku': 'WAX-FUSSO-LITE',
        'name': 'Fusso Coat 12-Months Wax Lite Color Formulation (250g)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'Soft99',
        'unit': 'Piece',
        'purchasePrice': 1200, 'sellingPrice': 2250, 'wholesalePrice': 1650,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 25
    },
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202723.png',
        'clean_name': 'wax_fusso_coat_dark_200g.png',
        'sku': 'WAX-FUSSO-DARK',
        'name': 'Fusso Coat 12-Months Wax Dark Color Formulation (200g)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'Soft99',
        'unit': 'Piece',
        'purchasePrice': 1200, 'sellingPrice': 2250, 'wholesalePrice': 1650,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 25
    },
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202728.png',
        'clean_name': 'wax_spray_wax_5l.png',
        'sku': 'WAX-SPRAY-5L',
        'name': 'BigBoyz Instant Hydrophobic Carnauba Spray Wax (5L)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'BigBoyz',
        'unit': 'Can',
        'purchasePrice': 1400, 'sellingPrice': 2490, 'wholesalePrice': 1850,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 30
    },
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202735.png',
        'clean_name': 'booster_ceramic_spray_500ml.png',
        'sku': 'WAX-CER-SPRY-500',
        'name': 'Ceramic Spray SiO2 Quick Detailer & Top Coat (500ml)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 550, 'sellingPrice': 1190, 'wholesalePrice': 820,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 40
    },
    {
        'folder': 'wax_and_ceramic_boosters',
        'file': 'Screenshot 2026-11-30 202741.png',
        'clean_name': 'booster_graphene_spray_500ml.png',
        'sku': 'WAX-GR-SPRY-500',
        'name': 'Graphene Hydrophobic Maintenance Detailer Spray (500ml)',
        'category': 'Wax & Ceramic Boosters',
        'brand': 'BigBoyz',
        'unit': 'Bottle',
        'purchasePrice': 650, 'sellingPrice': 1390, 'wholesalePrice': 950,
        'gstRate': 18, 'hsnCode': '3405', 'stockQuantity': 40
    },

    # 10. POLISHING PADS (9)
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203212.png',
        'clean_name': 'pad_foam_black_finishing.png',
        'sku': 'PAD-BLK-FIN-6',
        'name': 'Pro Waffle Foam Black Ultra-Fine Finishing Pad 6"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 220, 'sellingPrice': 490, 'wholesalePrice': 340,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 50
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203220.png',
        'clean_name': 'pad_foam_green_medium_cut.png',
        'sku': 'PAD-GRN-MED-6',
        'name': 'Pro Dense Foam Green Medium Cutting Pad 6"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 240, 'sellingPrice': 520, 'wholesalePrice': 360,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 50
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203229.png',
        'clean_name': 'pad_foam_yellow_medium_cut.png',
        'sku': 'PAD-YEL-POL-6',
        'name': 'Pro Open-Cell Foam Yellow Polishing Pad 6"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 240, 'sellingPrice': 520, 'wholesalePrice': 360,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 50
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203235.png',
        'clean_name': 'pad_foam_blue_heavy_cut.png',
        'sku': 'PAD-BLU-CUT-6',
        'name': 'Pro Hard Compound Foam Blue Heavy Cutting Pad 6"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 260, 'sellingPrice': 560, 'wholesalePrice': 390,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 45
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203241.png',
        'clean_name': 'pad_flash_microfiber.png',
        'sku': 'PAD-FLASH-MF-5',
        'name': 'Flash Extreme Cut Microfiber Polishing Pad 5"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 320, 'sellingPrice': 690, 'wholesalePrice': 480,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 40
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203418.png',
        'clean_name': 'pad_wool_single_side.png',
        'sku': 'PAD-WOOL-SGL-6',
        'name': '100% Twisted Natural Wool Single-Side Cutting Pad 6"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 340, 'sellingPrice': 750, 'wholesalePrice': 520,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 35
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203422.png',
        'clean_name': 'pad_wool_double_side.png',
        'sku': 'PAD-WOOL-DBL-7',
        'name': 'Double-Sided Heavy Rotary Wool Buffing Pad 7"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 420, 'sellingPrice': 890, 'wholesalePrice': 620,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 30
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203428.png',
        'clean_name': 'pad_wool_short_nap.png',
        'sku': 'PAD-WOOL-SHRT-5',
        'name': 'Short Nap Lambswool Fast Finish Orbital Pad 5"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 310, 'sellingPrice': 670, 'wholesalePrice': 460,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 35
    },
    {
        'folder': 'polishing_pads',
        'file': 'Screenshot 2026-11-30 203433.png',
        'clean_name': 'pad_rayon_glass_polishing.png',
        'sku': 'PAD-RAYON-GLS-5',
        'name': 'Rayon Fiber Scratch Removal Glass Polishing Disc 5"',
        'category': 'Polishing Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 260, 'sellingPrice': 580, 'wholesalePrice': 400,
        'gstRate': 18, 'hsnCode': '6805', 'stockQuantity': 40
    },

    # 11. APPLICATOR PADS, MICROFIBRES & MASKING (12)
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203811.png',
        'clean_name': 'microfiber_ceramic_pad.png',
        'sku': 'CLT-CER-PAD-12',
        'name': 'Premium Ceramic Microfiber Hand Applicator Pad (Pack of 2)',
        'category': 'Applicator Pads',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 140, 'sellingPrice': 320, 'wholesalePrice': 220,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 60
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203816.png',
        'clean_name': 'wash_mitt_microfiber.png',
        'sku': 'CLT-MITT-WSH',
        'name': 'Ultra-Plush Chenille Scratch-Free Car Wash Mitt',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 160, 'sellingPrice': 390, 'wholesalePrice': 270,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 50
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203823.png',
        'clean_name': 'masking_tape_detailing.png',
        'sku': 'MSK-TAPE-PRO',
        'name': 'Automotive Precision Heat Resistant Masking Tape (3 Rolls)',
        'category': 'Masking Materials',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 150, 'sellingPrice': 340, 'wholesalePrice': 230,
        'gstRate': 18, 'hsnCode': '4811', 'stockQuantity': 80
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203828.png',
        'clean_name': 'masking_plastic_cover_roll.png',
        'sku': 'MSK-CVR-ROLL',
        'name': 'Electrostatic Pre-Taped Vehicle Masking Film Roll (4m x 20m)',
        'category': 'Masking Materials',
        'brand': 'BigBoyz',
        'unit': 'Roll',
        'purchasePrice': 380, 'sellingPrice': 790, 'wholesalePrice': 550,
        'gstRate': 18, 'hsnCode': '3920', 'stockQuantity': 35
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203833.png',
        'clean_name': 'microfiber_1100gsm_drying_towel.png',
        'sku': 'CLT-DRY-1100',
        'name': '1100 GSM Monster Twist Dual-Pile Microfiber Drying Towel',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 520, 'sellingPrice': 1199, 'wholesalePrice': 820,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 60
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203838.png',
        'clean_name': 'microfiber_550gsm_towel.png',
        'sku': 'CLT-PLSH-550',
        'name': '550 GSM Korean Edgeless Plush Buffing Towel (Pack of 3)',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 340, 'sellingPrice': 790, 'wholesalePrice': 540,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 55
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203843.png',
        'clean_name': 'applicator_ceramic_block_rectangle.png',
        'sku': 'APP-CER-RECT-5',
        'name': 'Dual-Density Foam Ceramic Coating Applicator Blocks (Set of 5)',
        'category': 'Applicator Pads',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 110, 'sellingPrice': 280, 'wholesalePrice': 180,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 75
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203850.png',
        'clean_name': 'applicator_pearl_ceramic.png',
        'sku': 'APP-PEARL-PAD',
        'name': 'Pearl Microfiber Ergonomic Coating Applicator Sponge',
        'category': 'Applicator Pads',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 85, 'sellingPrice': 210, 'wholesalePrice': 140,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 70
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203855.png',
        'clean_name': 'applicator_round_microfiber.png',
        'sku': 'APP-RND-MF-3',
        'name': 'Circular Microfiber Foam Polish Applicators (Pack of 3)',
        'category': 'Applicator Pads',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 120, 'sellingPrice': 290, 'wholesalePrice': 190,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 65
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203910.png',
        'clean_name': 'microfiber_suede_cloth_pack.png',
        'sku': 'CLT-SUEDE-10X10',
        'name': 'Ultra-Smooth Optical Grade Suede Coating Cloths (10x10cm, Pack of 10)',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 130, 'sellingPrice': 320, 'wholesalePrice': 210,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 80
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203915.png',
        'clean_name': 'microfiber_400gsm_edgeless_towel.png',
        'sku': 'CLT-EDG-400-5',
        'name': '400 GSM Laser-Cut Edgeless All-Purpose Microfiber Towels (Pack of 5)',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Pack',
        'purchasePrice': 290, 'sellingPrice': 690, 'wholesalePrice': 480,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 60
    },
    {
        'folder': 'applicator_pads_and_microfibre_cloths_and_masking_materials',
        'file': 'Screenshot 2026-11-30 203922.png',
        'clean_name': 'microfiber_waffle_glass_cloth.png',
        'sku': 'CLT-WAFFLE-GLS',
        'name': 'Lint-Free Waffle Weave Windshield & Glass Cleaning Towel',
        'category': 'Microfibre Cloths',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 110, 'sellingPrice': 260, 'wholesalePrice': 175,
        'gstRate': 5, 'hsnCode': '6307', 'stockQuantity': 70
    },

    # 12. DETAILING ACCESSORIES & MACHINES (15)
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203546.png',
        'clean_name': 'acc_under_body_gun.png',
        'sku': 'ACC-GUN-UNDR',
        'name': 'Pneumatic Underbody Anti-Rust Coating Spray Gun with Probe',
        'category': 'Machines & Tools',
        'brand': 'BigBoyz',
        'unit': 'Piece',
        'purchasePrice': 750, 'sellingPrice': 1590, 'wholesalePrice': 1150,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 20
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203551.png',
        'clean_name': 'acc_garage_2_step_ladder.png',
        'sku': 'ACC-LADDER-2STEP',
        'name': 'Heavy Duty Non-Slip Garage 2-Step Work Platform Ladder',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 1600, 'sellingPrice': 3200, 'wholesalePrice': 2400,
        'gstRate': 18, 'hsnCode': '7616', 'stockQuantity': 12
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203557.png',
        'clean_name': 'acc_wall_brush_holder.png',
        'sku': 'ACC-HLD-BRUSH',
        'name': 'Wall Mounted Multi-Slot Detailing Brush & Bottle Organizer',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 650, 'sellingPrice': 1390, 'wholesalePrice': 980,
        'gstRate': 18, 'hsnCode': '7326', 'stockQuantity': 25
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203602.png',
        'clean_name': 'tool_hot_box_air_sanitizer.png',
        'sku': 'TOL-HOTBOX-SAN',
        'name': 'Hot Box Thermal Fogging Machine Cabin Air Sanitizer',
        'category': 'Machines & Tools',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 2400, 'sellingPrice': 4999, 'wholesalePrice': 3700,
        'gstRate': 18, 'hsnCode': '8424', 'stockQuantity': 15
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203608.png',
        'clean_name': 'acc_wall_bottle_machine_holder.png',
        'sku': 'ACC-HLD-BTL-MCH',
        'name': 'Wall Mounted 5-Bottle Dispenser & Dual Polisher Rack',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 950, 'sellingPrice': 1990, 'wholesalePrice': 1450,
        'gstRate': 18, 'hsnCode': '7326', 'stockQuantity': 18
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203613.png',
        'clean_name': 'acc_garage_roller_creeper.png',
        'sku': 'ACC-CREEPER-SEAT',
        'name': 'Ergonomic 360° Swivel Roller Creeper Detailing Stool with Trays',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 1800, 'sellingPrice': 3890, 'wholesalePrice': 2800,
        'gstRate': 18, 'hsnCode': '9401', 'stockQuantity': 14
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203618.png',
        'clean_name': 'acc_pegboard_accessories_board.png',
        'sku': 'ACC-PEGBOARD-MTL',
        'name': 'Modular Steel Workshop Detailing Wall Pegboard Tool System',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 2200, 'sellingPrice': 4500, 'wholesalePrice': 3300,
        'gstRate': 18, 'hsnCode': '7326', 'stockQuantity': 10
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203623.png',
        'clean_name': 'acc_polisher_machine_wall_holder.png',
        'sku': 'ACC-HLD-SINGLE',
        'name': 'Heavy Gauge Rubber-Coated Single Polisher Wall Cradle',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 450, 'sellingPrice': 990, 'wholesalePrice': 690,
        'gstRate': 18, 'hsnCode': '7326', 'stockQuantity': 30
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203628.png',
        'clean_name': 'acc_heavy_duty_tool_cart_trolley.png',
        'sku': 'ACC-TROLLEY-3TIER',
        'name': '3-Tier Mobile Detailing Workshop Service Cart with Pegboard',
        'category': 'Detailing Accessories',
        'brand': 'Studio Pro',
        'unit': 'Piece',
        'purchasePrice': 3500, 'sellingPrice': 7490, 'wholesalePrice': 5400,
        'gstRate': 18, 'hsnCode': '8716', 'stockQuantity': 8
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203633.png',
        'clean_name': 'tool_mini_cordless_polisher_kit.png',
        'sku': 'MCH-MINI-CORDLESS',
        'name': 'Micro Cordless Precision Spot Polisher Kit (Rotary/DA 1"/2")',
        'category': 'Machines & Tools',
        'brand': 'Rupes',
        'unit': 'Kit',
        'purchasePrice': 7500, 'sellingPrice': 15900, 'wholesalePrice': 11800,
        'gstRate': 18, 'hsnCode': '8467', 'stockQuantity': 12
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203639.png',
        'clean_name': 'machine_dual_action_polisher.png',
        'sku': 'MCH-DA-15MM',
        'name': 'Dual Action Random Orbital Polisher Machine 15mm Throw (5")',
        'category': 'Machines & Tools',
        'brand': 'Rupes',
        'unit': 'Piece',
        'purchasePrice': 8500, 'sellingPrice': 17500, 'wholesalePrice': 13000,
        'gstRate': 18, 'hsnCode': '8467', 'stockQuantity': 15
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203645.png',
        'clean_name': 'machine_rotary_polisher.png',
        'sku': 'MCH-ROTARY-1200W',
        'name': 'High-Torque Speed Rotary Polisher Machine 1200W (5")',
        'category': 'Machines & Tools',
        'brand': 'Rupes',
        'unit': 'Piece',
        'purchasePrice': 7800, 'sellingPrice': 15900, 'wholesalePrice': 11900,
        'gstRate': 18, 'hsnCode': '8467', 'stockQuantity': 15
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203651.png',
        'clean_name': 'machine_premium_rotary_polisher.png',
        'sku': 'MCH-PREM-ROT-5IN',
        'name': 'Studio Pro Elite Ergonomic Rotary Buffer Machine (3"/5")',
        'category': 'Machines & Tools',
        'brand': 'Rupes',
        'unit': 'Piece',
        'purchasePrice': 9200, 'sellingPrice': 18900, 'wholesalePrice': 14200,
        'gstRate': 18, 'hsnCode': '8467', 'stockQuantity': 10
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203656.png',
        'clean_name': 'acc_rotary_backing_plate.png',
        'sku': 'ACC-PLT-ROTARY-5',
        'name': 'Flexible Polyurethane M14 Rotary Backing Plate 5"',
        'category': 'Detailing Accessories',
        'brand': 'Rupes',
        'unit': 'Piece',
        'purchasePrice': 350, 'sellingPrice': 790, 'wholesalePrice': 550,
        'gstRate': 18, 'hsnCode': '8466', 'stockQuantity': 40
    },
    {
        'folder': 'detailing_accessories_and_polishing_machines',
        'file': 'Screenshot 2026-11-30 203701.png',
        'clean_name': 'acc_dc_refinish_rotary_backing_plate.png',
        'sku': 'ACC-PLT-VENT-5',
        'name': 'DC Refinish Heat-Dissipating Vented Rotary Backing Plate 5"',
        'category': 'Detailing Accessories',
        'brand': 'Rupes',
        'unit': 'Piece',
        'purchasePrice': 420, 'sellingPrice': 920, 'wholesalePrice': 640,
        'gstRate': 18, 'hsnCode': '8466', 'stockQuantity': 35
    }
]

print(f'Total products structured: {len(products_data)}')

# Copy & rename files
copied_count = 0
missing_count = 0

for item in products_data:
    src_path = os.path.join(scratch_base, item['folder'], item['file'])
    dest_be = os.path.join(backend_uploads, item['clean_name'])
    dest_fe = os.path.join(frontend_public, item['clean_name'])
    
    if os.path.exists(src_path):
        shutil.copyfile(src_path, dest_be)
        shutil.copyfile(src_path, dest_fe)
        copied_count += 1
    else:
        print(f"Warning: File not found: {src_path}")
        missing_count += 1

print(f'Copied {copied_count} files to backend and frontend. Missing: {missing_count}')

# Write JSON metadata
json_out = r'd:/detailing_studio/backend/scripts/products_108_catalog.json'
with open(json_out, 'w', encoding='utf-8') as f:
    json.dump(products_data, f, indent=2)

print(f'Saved catalog metadata to: {json_out}')
