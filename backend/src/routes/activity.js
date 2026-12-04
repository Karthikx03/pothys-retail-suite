import { Router } from 'express';
import ActivityLog from '../models/ActivityLog.js';
import { requireRole } from '../middleware/auth.js';
import { paginate } from '../utils/paginate.js';

const router = Router();
router.use(requireRole('manager'));

router.get('/', async (req, res) => {
  const filter = req.query.entity ? { entity: req.query.entity } : {};
  res.json(await paginate(ActivityLog, filter, req.query));
});

export default router;
