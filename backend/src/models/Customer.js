import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

/** The shared counter account for anonymous sales; it never earns loyalty points or gets credit. */
export const WALK_IN_MOBILE = '9000000000';

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, unique: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    // Running totals maintained by the invoice / payment services
    totalBilled: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    loyaltyPoints: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

customerSchema.virtual('outstanding').get(function outstanding() {
  if (this.totalBilled == null || this.totalPaid == null) return undefined; // not selected
  return Math.max(0, Math.round((this.totalBilled - this.totalPaid) * 100) / 100);
});

customerSchema.plugin(toJSONPlugin);
export default mongoose.model('Customer', customerSchema);
