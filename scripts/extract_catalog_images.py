import os
from PIL import Image

BASE_USER_DIR = r"C:/Users/Victus/.gemini/antigravity/brain/c22c0aa8-5ac2-4df3-b9b3-70ec640be3c1/.user_uploaded"
DEST_DIRS = [
    r"D:/detailing_studio/backend/uploads/products",
    r"D:/detailing_studio/frontend/public/products"
]

for d in DEST_DIRS:
    os.makedirs(d, exist_ok=True)

crops = [
    # Rodim PPF Rolls
    ("media_1796045031208_72894c92.jpg", "rodim_r_star.jpg", (25, 170, 290, 360)),
    ("media_1796045031208_72894c92.jpg", "rodim_r1.jpg", (315, 170, 580, 360)),
    ("media_1796045031208_72894c92.jpg", "rodim_r2.jpg", (25, 420, 290, 610)),
    ("media_1796045031208_72894c92.jpg", "rodim_r2_matt.jpg", (315, 420, 580, 610)),
    ("media_1796045031208_72894c92.jpg", "rodim_r3_pro.jpg", (25, 660, 290, 850)),
    ("media_1796045031208_72894c92.jpg", "rodim_r_plus_black.jpg", (315, 660, 580, 850)),
    
    # Washing & Enrichment Products (BigBoyz)
    ("media_1796044915360_1fc31ba2.png", "bigboyz_snow_foam.png", (65, 170, 240, 390)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_offroad_shampoo.png", (250, 170, 420, 390)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_pvlr.png", (430, 170, 590, 390)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_upholstery_cleaner.png", (65, 420, 240, 640)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_window_cleaner.png", (250, 420, 420, 640)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_super_degreaser.png", (430, 420, 590, 640)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_tyre_brightner.png", (65, 670, 240, 860)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_dashboard_delight.png", (250, 670, 420, 860)),
    ("media_1796044915360_1fc31ba2.png", "bigboyz_wash_wax.png", (430, 670, 590, 860)),

    # Polishing Compounds & Decon
    ("media_1796044947793_3c4341d8.jpg", "heavy_cut_compound.jpg", (60, 150, 200, 360)),
    ("media_1796044947793_3c4341d8.jpg", "extreme_cut_compound.jpg", (205, 150, 335, 360)),
    ("media_1796044947793_3c4341d8.jpg", "swirl_eraser.jpg", (340, 150, 470, 360)),
    ("media_1796044947793_3c4341d8.jpg", "extreme_shine.jpg", (475, 150, 600, 360)),
    ("media_1796044947793_3c4341d8.jpg", "water_spot_remover.jpg", (40, 520, 180, 730)),
    ("media_1796044947793_3c4341d8.jpg", "tar_bug_remover.jpg", (185, 520, 330, 730)),
    ("media_1796044947793_3c4341d8.jpg", "iron_fallout_d76.jpg", (340, 520, 460, 730)),
    ("media_1796044947793_3c4341d8.jpg", "ipa_panel_wipe.jpg", (465, 520, 600, 730)),
    ("media_1796044947793_3c4341d8.jpg", "clay_mitt.jpg", (140, 770, 270, 860)),
    ("media_1796044947793_3c4341d8.jpg", "clay_bar.jpg", (340, 770, 550, 860)),

    # Ceramic Coatings
    ("media_1796044977163_d13b7e81.png", "ceramic_coating_9h_pro.png", (130, 140, 260, 340)),
    ("media_1796044977163_d13b7e81.png", "graphene_coating_10h.png", (270, 140, 400, 340)),
    ("media_1796044977163_d13b7e81.png", "marine_graphene_10h.png", (420, 140, 550, 340)),
    ("media_1796044977163_d13b7e81.png", "diamond_graphene_10h.png", (100, 390, 260, 560)),
    ("media_1796044977163_d13b7e81.png", "obsidian_coating.png", (270, 390, 400, 560)),
    ("media_1796044977163_d13b7e81.png", "black_dress_pro.png", (420, 390, 550, 560)),
    ("media_1796044977163_d13b7e81.png", "polishing_pads_collection.png", (30, 680, 580, 830)),

    # Microfibre & Applicators
    ("media_1796045000860_5c30c5cc.jpg", "microfibre_drying_towel_1100gsm.jpg", (250, 380, 420, 510)),
    ("media_1796045000860_5c30c5cc.jpg", "microfibre_towel_550gsm.jpg", (430, 380, 590, 510)),
    ("media_1796045000860_5c30c5cc.jpg", "ceramic_applicator_block.jpg", (70, 560, 240, 700)),
    ("media_1796045000860_5c30c5cc.jpg", "pearl_ceramic_applicator.jpg", (250, 560, 420, 700)),
    ("media_1796045000860_5c30c5cc.jpg", "suede_cloth_pack.jpg", (50, 740, 230, 855)),
    ("media_1796045000860_5c30c5cc.jpg", "edgeless_towel_400gsm.jpg", (240, 740, 410, 855)),
    ("media_1796045000860_5c30c5cc.jpg", "glass_cloth.jpg", (420, 740, 590, 855)),
    ("media_1796045000860_5c30c5cc.jpg", "masking_tape_pro.jpg", (430, 180, 590, 320)),

    # Wax & Spray Triggers
    ("media_1796044963947_15c6a2fa.jpg", "super_finish_wax.jpg", (50, 150, 170, 310)),
    ("media_1796044963947_15c6a2fa.jpg", "fusso_coat_lite.jpg", (175, 150, 300, 310)),
    ("media_1796044963947_15c6a2fa.jpg", "fusso_coat_dark.jpg", (305, 150, 430, 310)),
    ("media_1796044963947_15c6a2fa.jpg", "spray_wax_5l.jpg", (435, 150, 580, 310)),
    ("media_1796044963947_15c6a2fa.jpg", "ceramic_spray_500ml.jpg", (160, 370, 290, 530)),
    ("media_1796044963947_15c6a2fa.jpg", "graphene_spray_500ml.jpg", (330, 370, 460, 530)),
    ("media_1796044963947_15c6a2fa.jpg", "super_foamer.jpg", (260, 650, 390, 840)),
    ("media_1796044963947_15c6a2fa.jpg", "foam_lance_brass.jpg", (420, 650, 580, 840)),

    # Aerosols
    ("media_1796044931991_70e6bf52.png", "engine_coating_aerosol.png", (200, 190, 320, 410)),
    ("media_1796044931991_70e6bf52.png", "rat_repellent_spray.png", (330, 190, 440, 410)),
    ("media_1796044931991_70e6bf52.png", "chain_lube_aerosol.png", (450, 190, 560, 410)),
]

success_count = 0
for src_file, out_name, bbox in crops:
    src_path = os.path.join(BASE_USER_DIR, src_file)
    if not os.path.exists(src_path):
        print(f"Skipping {src_file}: file not found")
        continue

    img = Image.open(src_path)
    # Clip bbox to image dimensions
    w, h = img.size
    x1, y1, x2, y2 = bbox
    x1 = max(0, min(x1, w - 1))
    y1 = max(0, min(y1, h - 1))
    x2 = max(x1 + 10, min(x2, w))
    y2 = max(y1 + 10, min(y2, h))

    cropped = img.crop((x1, y1, x2, y2))
    
    # Save to all destination directories
    for d in DEST_DIRS:
        target_path = os.path.join(d, out_name)
        if out_name.endswith(".jpg") and cropped.mode == "RGBA":
            # Convert RGBA to RGB for JPEG
            bg = Image.new("RGB", cropped.size, (255, 255, 255))
            bg.paste(cropped, mask=cropped.split()[3])
            bg.save(target_path, "JPEG", quality=90)
        else:
            cropped.save(target_path, quality=90)
    
    success_count += 1
    print(f"Extracted {out_name} ({x2-x1}x{y2-y1})")

print(f"\nSuccessfully extracted and optimized {success_count} real product images!")
