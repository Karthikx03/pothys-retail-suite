import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'bank'];

const lineSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    hsnCode: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 }, // flat rupees off this line
    taxRate: { type: Number, required: true, min: 0 },
    taxableValue: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
    returnedQty: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    invoiceDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    items: { type: [lineSchema], validate: (v) => v.length > 0 },
    taxType: { type: String, enum: ['intra', 'inter'], default: 'intra' },
    subtotal: { type: Number, required: true }, // sum of qty * price before discounts
    discountTotal: { type: Number, default: 0 },
    taxableTotal: { type: Number, required: true },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    amountReturned: { type: Number, default: 0 },
    loyaltyPoints: { type: Number, default: 0 }, // points granted for this bill, reversed exactly on cancel
    status: { type: String, enum: ['unpaid', 'partial', 'paid', 'cancelled'], default: 'unpaid' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

invoiceSchema.virtual('balance').get(function balance() {
  if (this.grandTotal === undefined) return undefined; // not selected in this query
  if (this.status === 'cancelled') return 0;
  return Math.max(0, Math.round((this.grandTotal - this.amountReturned - this.amountPaid) * 100) / 100);
});
lineSchema.plugin(toJSONPlugin);

invoiceSchema.virtual('isOverdue').get(function isOverdue() {
  if (this.status === undefined) return undefined;
  return this.status !== 'cancelled' && this.status !== 'paid' && this.dueDate < new Date();
});

invoiceSchema.index({ invoiceDate: -1 });
invoiceSchema.index({ customer: 1, invoiceDate: -1 });
invoiceSchema.index({ status: 1 });

invoiceSchema.plugin(toJSONPlugin);
export default mongoose.model('Invoice', invoiceSchema);
