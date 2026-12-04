import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

export const CATEGORIES = [
  'Silk Sarees',
  'Cotton Sarees',
  'Designer Sarees',
  'Salwar & Kurtis',
  'Lehengas',
  "Men's Ethnic",
  "Men's Formal",
  'Kids Wear',
  'Dhotis & Veshtis',
  'Home Textiles',
  'Accessories',
];

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    barcode: { type: String, trim: true, default: '' },
    category: { type: String, required: true, trim: true },
    brand: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 5, min: 0, max: 28 },
    hsnCode: { type: String, trim: true, default: '' },
    stock: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 5, min: 0 },
    unit: { type: String, default: 'pcs', trim: true },
    imageUrl: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

productSchema.virtual('isLowStock').get(function isLowStock() {
  return this.stock <= this.reorderLevel;
});

productSchema.index({ category: 1 });
productSchema.index({ barcode: 1 });

productSchema.plugin(toJSONPlugin);
export default mongoose.model('Product', productSchema);
