import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';
import { PAYMENT_METHODS } from './Invoice.js';

const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    reference: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

paymentSchema.index({ paidAt: -1 });
paymentSchema.plugin(toJSONPlugin);
export default mongoose.model('Payment', paymentSchema);
