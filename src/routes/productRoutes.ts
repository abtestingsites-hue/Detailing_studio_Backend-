import { Router, Request, Response } from 'express';
import { ProductService } from '../services/productService';
import { getDefaultTenantId } from '../middleware/tenant';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET all products with filtering (category, brand, search, lowStock, outOfStock, isPpf)
router.get('/', requirePermission('products.view', 'pos.view', 'inventory.view', 'quotations.view'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { search, category, categoryId, brand, brandId, status, lowStock, outOfStock, isPpf } = req.query;

    const result = await ProductService.listProducts(tenantId, {
      search: search ? String(search) : undefined,
      category: category ? String(category) : undefined,
      categoryId: categoryId ? String(categoryId) : undefined,
      brand: brand ? String(brand) : undefined,
      brandId: brandId ? String(brandId) : undefined,
      status: status ? String(status) : undefined,
      lowStock: lowStock === 'true',
      outOfStock: outOfStock === 'true',
      isPpf: isPpf === 'true',
    });

    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET single product details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const product = await ProductService.getProductById(tenantId, req.params.id);
    return res.json({ success: true, product });
  } catch (err: any) {
    return res.status(404).json({ success: false, error: err.message });
  }
});

// CREATE new product
router.post('/', requirePermission('products.create'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const product = await ProductService.createProduct(tenantId, req.body);
    return res.status(201).json({ success: true, product });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// UPDATE product
router.put('/:id', requirePermission('products.edit'), async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const product = await ProductService.updateProduct(tenantId, req.params.id, req.body);
    return res.json({ success: true, product });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// CATEGORIES ENDPOINTS
router.get('/meta/categories', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const categories = await ProductService.listCategories(tenantId);
    return res.json({ success: true, categories });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meta/categories', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const category = await ProductService.upsertCategory(tenantId, req.body);
    return res.status(201).json({ success: true, category });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// BRANDS ENDPOINTS
router.get('/meta/brands', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const brands = await ProductService.listBrands(tenantId);
    return res.json({ success: true, brands });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meta/brands', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const brand = await ProductService.upsertBrand(tenantId, req.body);
    return res.status(201).json({ success: true, brand });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// BATCH CATALOGUE IMPORT
router.post('/import-catalogue', async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || (await getDefaultTenantId());
    const { items } = req.body;
    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, error: 'Items array required for import' });
    }
    const result = await ProductService.importCatalogue(tenantId, items);
    return res.json({ success: true, result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

export default router;
