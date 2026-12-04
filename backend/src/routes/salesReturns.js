import { Router } from 'express';
import SalesReturn from '../models/SalesReturn.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { salesReturnSchema } from './schemas.js';
import { paginate } from '../utils/paginate.js';
import { createReturn } from '../services/returnService.js';

const router = Router();
router.use(requireRole('manager'));

router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.q) filter.returnNumber = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  res.json(
    await paginate(SalesReturn, filter, req.query, {
      populate: [{ path: 'customer', select: 'name mobile' }, { path: 'invoice', select: 'invoiceNumber' }, { path: 'processedBy', select: 'name' }],
    }),
  );
});

router.post('/', validate(salesReturnSchema), async (req, res) => {
  res.status(201).json(await createReturn(req.body, req.user));
});

export default router;
