import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: { type: String, default: 'system' },
    action: { type: String, required: true }, // e.g. invoice.create
    entity: { type: String, required: true },
    entityId: { type: String, default: '' },
    message: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activitySchema.index({ createdAt: -1 });
activitySchema.plugin(toJSONPlugin);
const ActivityLog = mongoose.model('ActivityLog', activitySchema);

/** Fire-and-forget audit entry; never blocks or fails the request. */
export function logActivity(user, action, entity, entityId, message) {
  ActivityLog.create({
    user: user?._id,
    userName: user?.name || 'system',
    action,
    entity,
    entityId: entityId ? String(entityId) : '',
    message,
  }).catch(() => {});
}

export default ActivityLog;
