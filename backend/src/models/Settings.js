import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'store' },
    storeName: { type: String, default: 'Pothys – Nagercoil' },
    tagline: { type: String, default: 'Celebrate Shopping' },
    address: { type: String, default: 'Main Road, Nagercoil, Tamil Nadu 629001' },
    phone: { type: String, default: '+91 4652 000000' },
    email: { type: String, default: 'nagercoil@pothys.example' },
    gstin: { type: String, default: '33AAAAA0000A1Z5' },
    stateCode: { type: String, default: '33' },
    invoicePrefix: { type: String, default: 'INV' },
    defaultDueDays: { type: Number, default: 15, min: 0 },
    invoiceFooter: { type: String, default: 'Thank you for shopping with us! Goods once sold can be exchanged within 7 days with bill.' },
    loyaltyPointsPerHundred: { type: Number, default: 1, min: 0 },
    currencySymbol: { type: String, default: '₹' },
  },
  { timestamps: true },
);

settingsSchema.plugin(toJSONPlugin);
const Settings = mongoose.model('Settings', settingsSchema);

export async function getSettings() {
  return Settings.findOneAndUpdate({ _id: 'store' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
}

export default Settings;
