import { Router } from 'express';
import User from '../models/User.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { userCreateSchema, userUpdateSchema } from './schemas.js';
import { notFound, badRequest } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();
router.use(requireRole('admin'));

router.get('/', async (_req, res) => {
  res.json({ data: await User.find().sort({ createdAt: 1 }) });
});

router.post('/', validate(userCreateSchema), async (req, res) => {
  const { password, ...rest } = req.body;
  const user = new User(rest);
  await user.setPassword(password);
  await user.save();
  logActivity(req.user, 'user.create', 'user', user._id, `Added staff account ${user.username} (${user.role})`);
  res.status(201).json(user);
});

router.patch('/:id', validate(userUpdateSchema), async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw notFound('User');
  const isSelf = String(user._id) === String(req.user._id);
  if (isSelf && (req.body.isActive === false || (req.body.role && req.body.role !== 'admin'))) {
    throw badRequest('You cannot disable or demote your own account');
  }
  const { password, ...rest } = req.body;
  Object.assign(user, rest);
  if (password) await user.setPassword(password);
  await user.save();
  logActivity(req.user, 'user.update', 'user', user._id, `Updated staff account ${user.username}`);
  res.json(user);
});

export default router;
