import { Router } from 'express';
import Customer from '../models/Customer.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { customerSchema } from './schemas.js';
import { paginate, searchFilter } from '../utils/paginate.js';
import { conflict, notFound } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();

router.get('/', async (req, res) => {
  const filter = searchFilter(req.query.q, ['name', 'mobile', 'email', 'city']);
  if (req.query.withDues === 'true') filter.$expr = { $gt: ['$totalBilled', '$totalPaid'] };
  res.json(await paginate(Customer, filter, req.query, { sort: { name: 1 } }));
});

router.get('/:id', async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw notFound('Customer');
  const [invoices, payments] = await Promise.all([
    Invoice.find({ customer: customer._id }).sort({ invoiceDate: -1 }).limit(50),
    Payment.find({ customer: customer._id }).sort({ paidAt: -1 }).limit(50).populate('invoice', 'invoiceNumber'),
  ]);
  res.json({ customer, invoices, payments });
});

router.post('/', validate(customerSchema), async (req, res) => {
  const customer = await Customer.create(req.body);
  logActivity(req.user, 'customer.create', 'customer', customer._id, `Added customer ${customer.name}`);
  res.status(201).json(customer);
});

router.put('/:id', validate(customerSchema), async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!customer) throw notFound('Customer');
  res.json(customer);
});

router.delete('/:id', requireRole('manager'), async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw notFound('Customer');
  if (await Invoice.exists({ customer: customer._id })) {
    throw conflict('This customer has invoices and cannot be deleted');
  }
  await customer.deleteOne();
  logActivity(req.user, 'customer.delete', 'customer', customer._id, `Deleted customer ${customer.name}`);
  res.status(204).end();
});

export default router;
