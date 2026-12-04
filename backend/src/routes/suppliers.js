import { Router } from 'express';
import Supplier from '../models/Supplier.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { supplierSchema } from './schemas.js';
import { paginate, searchFilter } from '../utils/paginate.js';
import { conflict, notFound } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();
router.use(requireRole('manager'));

router.get('/', async (req, res) => {
  const filter = searchFilter(req.query.q, ['name', 'contactPerson', 'phone', 'city']);
  res.json(await paginate(Supplier, filter, req.query, { sort: { name: 1 } }));
});

router.get('/:id', async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw notFound('Supplier');
  const orders = await PurchaseOrder.find({ supplier: supplier._id }).sort({ orderDate: -1 }).limit(50);
  res.json({ supplier, orders });
});

router.post('/', validate(supplierSchema), async (req, res) => {
  const supplier = await Supplier.create(req.body);
  logActivity(req.user, 'supplier.create', 'supplier', supplier._id, `Added supplier ${supplier.name}`);
  res.status(201).json(supplier);
});

router.put('/:id', validate(supplierSchema), async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!supplier) throw notFound('Supplier');
  res.json(supplier);
});

router.delete('/:id', async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw notFound('Supplier');
  if (await PurchaseOrder.exists({ supplier: supplier._id })) {
    throw conflict('This supplier has purchase orders and cannot be deleted; mark it inactive instead');
  }
  await supplier.deleteOne();
  res.status(204).end();
});

export default router;
