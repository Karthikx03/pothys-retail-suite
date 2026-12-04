import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

export const ADJUSTMENT_REASONS = ['damage', 'theft', 'correction', 'return_to_supplier', 'opening_stock', 'other'];

const stockAdjustmentSchema = new mongoose.Schema(
  {
    adjustmentNumber: { type: String, required: true, unique: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    change: { type: Number, required: true }, // positive adds stock, negative removes
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, enum: ADJUSTMENT_REASONS, required: true },
    notes: { type: String, trim: true, default: '' },
    adjustedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

stockAdjustmentSchema.plugin(toJSONPlugin);
export default mongoose.model('StockAdjustment', stockAdjustmentSchema);
