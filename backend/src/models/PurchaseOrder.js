import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const poLineSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitCost: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true },
});
poLineSchema.plugin(toJSONPlugin);

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    orderDate: { type: Date, default: Date.now },
    expectedDate: Date,
    receivedAt: Date,
    items: { type: [poLineSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'received', 'cancelled'], default: 'pending' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

purchaseOrderSchema.plugin(toJSONPlugin);
export default mongoose.model('PurchaseOrder', purchaseOrderSchema);
