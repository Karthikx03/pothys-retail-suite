import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

export const RETURN_REASONS = ['defective', 'wrong_item', 'size_issue', 'damaged', 'customer_request', 'other'];
export const REFUND_METHODS = ['cash', 'upi', 'card', 'bank', 'adjust_balance'];

const returnLineSchema = new mongoose.Schema({
  lineId: { type: mongoose.Schema.Types.ObjectId, required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  amount: { type: Number, required: true }, // tax-inclusive value refunded for this line
});
returnLineSchema.plugin(toJSONPlugin);

const salesReturnSchema = new mongoose.Schema(
  {
    returnNumber: { type: String, required: true, unique: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    items: { type: [returnLineSchema], validate: (v) => v.length > 0 },
    reason: { type: String, enum: RETURN_REASONS, required: true },
    refundMethod: { type: String, enum: REFUND_METHODS, required: true },
    totalAmount: { type: Number, required: true },
    refundedAmount: { type: Number, required: true }, // cash actually paid back
    notes: { type: String, trim: true, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

salesReturnSchema.plugin(toJSONPlugin);
export default mongoose.model('SalesReturn', salesReturnSchema);
