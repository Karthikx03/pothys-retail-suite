import { Router } from 'express';
import Settings, { getSettings } from '../models/Settings.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { settingsSchema } from './schemas.js';
import { logActivity } from '../models/ActivityLog.js';

const router = Router();

router.get('/', async (_req, res) => res.json(await getSettings()));

router.put('/', requireRole('admin'), validate(settingsSchema), async (req, res) => {
  await getSettings();
  const settings = await Settings.findByIdAndUpdate('store', req.body, { returnDocument: 'after', runValidators: true });
  logActivity(req.user, 'settings.update', 'settings', 'store', 'Updated store settings');
  res.json(settings);
});

export default router;
