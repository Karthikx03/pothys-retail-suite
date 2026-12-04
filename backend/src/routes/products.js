import { Router } from 'express';
import Product, { CATEGORIES } from '../models/Product.js';
import Invoice from '../models/Invoice.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import StockAdjustment from '../models/StockAdjustment.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { productSchema } from './schemas.js';
import { paginate, searchFilter } from '../utils/paginate.js';
import { notFound } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();

router.get('/categories', (_req, res) => res.json({ data: CATEGORIES }));

router.get('/', async (req, res) => {
  const filter = searchFilter(req.query.q, ['name', 'sku', 'barcode', 'brand']);
  if (req.query.category) filter.category = req.query.category;
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.lowStock === 'true') filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
  res.json(await paginate(Product, filter, req.query, { sort: { name: 1 } }));
});

router.get('/lookup/:code', async (req, res) => {
  const code = req.params.code.trim();
  const product = await Product.findOne({ isActive: true, $or: [{ barcode: code }, { sku: code.toUpperCase() }] });
  if (!product) throw notFound('Product');
  res.json(product);
});

router.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw notFound('Product');
  res.json(product);
});

router.post('/', requireRole('manager'), validate(productSchema), async (req, res) => {
  const product = await Product.create(req.body);
  logActivity(req.user, 'product.create', 'product', product._id, `Added product ${product.name}`);
  res.status(201).json(product);
});

router.put('/:id', requireRole('manager'), validate(productSchema), async (req, res) => {
  // Stock is only changed through invoices, purchase orders, returns and adjustments.
  const { stock: _ignored, ...rest } = req.body;
  const product = await Product.findByIdAndUpdate(req.params.id, rest, { returnDocument: 'after', runValidators: true });
  if (!product) throw notFound('Product');
  logActivity(req.user, 'product.update', 'product', product._id, `Updated product ${product.name}`);
  res.json(product);
});

router.delete('/:id', requireRole('manager'), async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw notFound('Product');
  const hasHistory = (
    await Promise.all([
      Invoice.exists({ 'items.product': product._id }),
      PurchaseOrder.exists({ 'items.product': product._id }),
      StockAdjustment.exists({ product: product._id }),
    ])
  ).some(Boolean);
  if (hasHistory) {
    // Keep sales, purchase and stock history intact: archive instead of deleting.
    product.isActive = false;
    await product.save();
    logActivity(req.user, 'product.archive', 'product', product._id, `Archived product ${product.name}`);
    return res.json({ archived: true, product });
  }
  await product.deleteOne();
  logActivity(req.user, 'product.delete', 'product', product._id, `Deleted product ${product.name}`);
  res.status(204).end();
});

export default router;
