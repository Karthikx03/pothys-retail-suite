import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, changePasswordSchema } from './schemas.js';
import { HttpError } from '../utils/errors.js';
import { logActivity } from '../models/ActivityLog.js';
import { config } from '../config.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.env === 'test' ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});

router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  const id = req.body.identifier.toLowerCase();
  const user = await User.findOne({ $or: [{ username: id }, { email: id }] });
  if (!user || !(await user.checkPassword(req.body.password))) {
    throw new HttpError(401, 'Incorrect username or password');
  }
  if (!user.isActive) throw new HttpError(403, 'This account has been disabled. Contact your administrator.');
  user.lastLoginAt = new Date();
  await user.save();
  logActivity(user, 'auth.login', 'user', user._id, `${user.name} signed in`);
  res.json({ token: signToken(user), user });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.post('/change-password', requireAuth, validate(changePasswordSchema), async (req, res) => {
  if (!(await req.user.checkPassword(req.body.currentPassword))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  await req.user.setPassword(req.body.newPassword);
  await req.user.save();
  res.json({ message: 'Password updated' });
});

export default router;
