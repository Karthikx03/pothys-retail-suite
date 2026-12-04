import { Router } from 'express';
import StockAdjustment from '../models/StockAdjustment.js';
import Product from '../models/Product.js';
import { nextNumber } from '../models/Counter.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { stockAdjustmentSchema } from './schemas.js';
import { paginate } from '../utils/paginate.js';
import { badRequest, notFound } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();
router.use(requireRole('manager'));

router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.reason) filter.reason = req.query.reason;
  if (req.query.productId) filter.product = req.query.productId;
  res.json(await paginate(StockAdjustment, filter, req.query, { populate: { path: 'adjustedBy', select: 'name' } }));
});

router.post('/', validate(stockAdjustmentSchema), async (req, res) => {
  const { productId, change, reason, notes } = req.body;
  const guard = change < 0 ? { stock: { $gte: -change } } : {};
  const before = await Product.findOneAndUpdate({ _id: productId, ...guard }, { $inc: { stock: change } }, { returnDocument: 'before' });
  if (!before) {
    const p = await Product.findById(productId);
    if (!p) throw notFound('Product');
    throw badRequest(`Cannot remove ${-change}; only ${p.stock} in stock`);
  }
  const adj = await StockAdjustment.create({
    adjustmentNumber: await nextNumber('ADJ'),
    product: before._id,
    productName: before.name,
    change,
    previousStock: before.stock,
    newStock: before.stock + change,
    reason,
    notes,
    adjustedBy: req.user._id,
  });
  logActivity(req.user, 'stock.adjust', 'product', before._id, `Adjusted ${before.name} by ${change > 0 ? '+' : ''}${change} (${reason.replace(/_/g, ' ')})`);
  res.status(201).json(adj);
});

export default router;
