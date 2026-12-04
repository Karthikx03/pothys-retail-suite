import { Router } from 'express';
import Payment from '../models/Payment.js';
import Customer from '../models/Customer.js';
import Invoice from '../models/Invoice.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { paymentSchema } from './schemas.js';
import { paginate } from '../utils/paginate.js';
import { parseRange, rangeMatch } from '../utils/dates.js';
import { recordPayment, deletePayment } from '../services/invoiceService.js';

const router = Router();

router.get('/', async (req, res) => {
  const filter = {};
  const { q, method } = req.query;
  if (method) filter.method = method;
  Object.assign(filter, rangeMatch('paidAt', parseRange(req.query)));
  if (q && q.trim()) {
    const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [customers, invoices] = await Promise.all([
      Customer.find({ $or: [{ name: rx }, { mobile: rx }] }).select('_id').limit(200),
      Invoice.find({ invoiceNumber: rx }).select('_id').limit(200),
    ]);
    filter.$or = [
      { paymentNumber: rx },
      { reference: rx },
      { customer: { $in: customers.map((c) => c._id) } },
      { invoice: { $in: invoices.map((i) => i._id) } },
    ];
  }
  res.json(
    await paginate(Payment, filter, req.query, {
      sort: { paidAt: -1 },
      populate: [{ path: 'customer', select: 'name mobile' }, { path: 'invoice', select: 'invoiceNumber grandTotal' }],
    }),
  );
});

router.post('/', validate(paymentSchema), async (req, res) => {
  res.status(201).json(await recordPayment(req.body, req.user));
});

router.delete('/:id', requireRole('manager'), async (req, res) => {
  await deletePayment(req.params.id, req.user);
  res.status(204).end();
});

export default router;
