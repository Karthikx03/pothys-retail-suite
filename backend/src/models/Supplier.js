import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true, default: '' },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    paymentTermsDays: { type: Number, default: 30, min: 0 },
    isActive: { type: Boolean, default: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

supplierSchema.plugin(toJSONPlugin);
export default mongoose.model('Supplier', supplierSchema);
