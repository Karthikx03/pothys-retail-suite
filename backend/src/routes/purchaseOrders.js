import { Router } from 'express';
import PurchaseOrder from '../models/PurchaseOrder.js';
import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import { nextNumber } from '../models/Counter.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { purchaseOrderSchema } from './schemas.js';
import { paginate } from '../utils/paginate.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { round2, inr } from '../utils/money.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();
router.use(requireRole('manager'));

router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.supplierId) filter.supplier = req.query.supplierId;
  if (req.query.q) filter.poNumber = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  res.json(await paginate(PurchaseOrder, filter, req.query, { sort: { orderDate: -1 }, populate: { path: 'supplier', select: 'name phone' } }));
});

router.get('/:id', async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id).populate('supplier').populate('createdBy', 'name');
  if (!po) throw notFound('Purchase order');
  res.json(po);
});

router.post('/', validate(purchaseOrderSchema), async (req, res) => {
  const supplier = await Supplier.findById(req.body.supplierId);
  if (!supplier) throw notFound('Supplier');
  const ids = req.body.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw badRequest('Each product can appear only once per order');
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = req.body.items.map((i) => {
    const p = byId.get(i.productId);
    if (!p) throw badRequest('One of the selected products no longer exists');
    return { product: p._id, name: p.name, sku: p.sku, quantity: i.quantity, unitCost: i.unitCost, lineTotal: round2(i.quantity * i.unitCost) };
  });
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const po = await PurchaseOrder.create({
    poNumber: await nextNumber('PO'),
    supplier: supplier._id,
    expectedDate: req.body.expectedDate ? new Date(req.body.expectedDate) : undefined,
    items,
    subtotal,
    taxTotal: req.body.taxTotal,
    total: round2(subtotal + req.body.taxTotal),
    notes: req.body.notes,
    createdBy: req.user._id,
  });
  logActivity(req.user, 'po.create', 'purchase_order', po._id, `Raised ${po.poNumber} with ${supplier.name} (${inr(po.total)})`);
  res.status(201).json(po);
});

router.post('/:id/receive', async (req, res) => {
  // Flip status first with a conditional update so stock can never be added twice.
  const po = await PurchaseOrder.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { status: 'received', receivedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!po) {
    if (!(await PurchaseOrder.exists({ _id: req.params.id }))) throw notFound('Purchase order');
    throw conflict('Only pending orders can be received');
  }
  await Promise.all(
    po.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity }, $set: { costPrice: i.unitCost } })),
  );
  logActivity(req.user, 'po.receive', 'purchase_order', po._id, `Received ${po.poNumber}; stock updated for ${po.items.length} item(s)`);
  res.json(po);
});

router.post('/:id/cancel', async (req, res) => {
  const po = await PurchaseOrder.findOneAndUpdate({ _id: req.params.id, status: 'pending' }, { status: 'cancelled' }, { returnDocument: 'after' });
  if (!po) {
    if (!(await PurchaseOrder.exists({ _id: req.params.id }))) throw notFound('Purchase order');
    throw conflict('Only pending orders can be cancelled');
  }
  logActivity(req.user, 'po.cancel', 'purchase_order', po._id, `Cancelled ${po.poNumber}`);
  res.json(po);
});

export default router;
