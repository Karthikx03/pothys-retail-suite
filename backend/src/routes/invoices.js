import { Router } from 'express';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import Payment from '../models/Payment.js';
import SalesReturn from '../models/SalesReturn.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { invoiceSchema } from './schemas.js';
import { paginate } from '../utils/paginate.js';
import { parseRange, rangeMatch } from '../utils/dates.js';
import { notFound } from '../utils/errors.js';
import { createInvoice, cancelInvoice } from '../services/invoiceService.js';
import { getSettings } from '../models/Settings.js';

const router = Router();

router.get('/', async (req, res) => {
  const filter = {};
  const { q, status, customerId } = req.query;
  if (status === 'overdue') {
    filter.status = { $in: ['unpaid', 'partial'] };
    filter.dueDate = { $lt: new Date() };
  } else if (status) {
    filter.status = status;
  }
  if (customerId) filter.customer = customerId;
  Object.assign(filter, rangeMatch('invoiceDate', parseRange(req.query)));
  if (q && q.trim()) {
    const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const customers = await Customer.find({ $or: [{ name: rx }, { mobile: rx }] }).select('_id').limit(200);
    filter.$or = [{ invoiceNumber: rx }, { customer: { $in: customers.map((c) => c._id) } }];
  }
  res.json(await paginate(Invoice, filter, req.query, { sort: { invoiceDate: -1, createdAt: -1 }, populate: { path: 'customer', select: 'name mobile' } }));
});

router.get('/:id', async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate('customer').populate('createdBy', 'name');
  if (!invoice) throw notFound('Invoice');
  const [payments, returns, settings] = await Promise.all([
    Payment.find({ invoice: invoice._id }).sort({ paidAt: 1 }),
    SalesReturn.find({ invoice: invoice._id }).sort({ createdAt: 1 }),
    getSettings(),
  ]);
  res.json({ invoice, payments, returns, store: settings });
});

router.post('/', validate(invoiceSchema), async (req, res) => {
  res.status(201).json(await createInvoice(req.body, req.user));
});

router.post('/:id/cancel', requireRole('manager'), async (req, res) => {
  res.json(await cancelInvoice(req.params.id, req.user));
});

export default router;
