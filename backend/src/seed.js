/**
 * Seeds a realistic demo store: staff accounts, a textile catalogue, suppliers,
 * customers and ~4 months of sales history. Every sale goes through the same
 * services the API uses, so stock, balances and reports stay consistent.
 *
 *   npm run seed            # wipe and reseed the configured database
 */
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './db.js';
import User from './models/User.js';
import Customer from './models/Customer.js';
import Product from './models/Product.js';
import Supplier from './models/Supplier.js';
import PurchaseOrder from './models/PurchaseOrder.js';
import StockAdjustment from './models/StockAdjustment.js';
import { getSettings } from './models/Settings.js';
import { nextNumber } from './models/Counter.js';
import { computeTotals, createInvoice, recordPayment, cancelInvoice } from './services/invoiceService.js';
import { createReturn } from './services/returnService.js';
import { round2 } from './utils/money.js';
import { addDays, startOfDay } from './utils/dates.js';

// Deterministic PRNG so every seed produces the same demo data.
let state = 20240611;
const rand = () => {
  state |= 0; state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));

// GST on apparel & textiles: 5% up to ₹2,500 per piece, 18% above.
const gstFor = (price) => (price <= 2500 ? 5 : 18);

const CATALOGUE = [
  ['Kanchipuram Pure Silk Saree – Temple Border', 'Silk Sarees', 'Pothys Signature', 18500, '5007'],
  ['Kanchipuram Silk Saree – Peacock Zari', 'Silk Sarees', 'Pothys Signature', 24900, '5007'],
  ['Arani Silk Saree – Checks', 'Silk Sarees', 'Arani Weavers', 7800, '5007'],
  ['Soft Silk Saree – Pastel Bloom', 'Silk Sarees', 'Pothys', 4200, '5007'],
  ['Mysore Crepe Silk Saree', 'Silk Sarees', 'KSIC', 11200, '5007'],
  ['Chettinad Cotton Saree – Kattam', 'Cotton Sarees', 'Karaikudi Looms', 1450, '5208'],
  ['Kovai Kora Cotton Saree', 'Cotton Sarees', 'Kovai Handloom', 1890, '5208'],
  ['Chanderi Cotton Saree', 'Cotton Sarees', 'Chanderi Craft', 2350, '5208'],
  ['Madurai Sungudi Saree', 'Cotton Sarees', 'Sungudi House', 990, '5208'],
  ['Organza Designer Saree – Floral', 'Designer Sarees', 'Pothys Studio', 3650, '5407'],
  ['Georgette Party Saree – Sequins', 'Designer Sarees', 'Pothys Studio', 2890, '5407'],
  ['Banarasi Katan Saree', 'Designer Sarees', 'Varanasi Looms', 9800, '5007'],
  ['Anarkali Kurti Set – Rayon', 'Salwar & Kurtis', 'Aurelia', 1299, '6204'],
  ['Cotton Straight Kurti', 'Salwar & Kurtis', 'W', 799, '6204'],
  ['Chanderi Salwar Material', 'Salwar & Kurtis', 'Pothys', 1590, '5208'],
  ['Palazzo Kurti Set – Printed', 'Salwar & Kurtis', 'Biba', 1999, '6204'],
  ['Bridal Lehenga – Zardosi', 'Lehengas', 'Pothys Bridal', 32500, '6204'],
  ['Half Saree Set – Pattu Pavadai', 'Lehengas', 'Pothys', 5600, '6204'],
  ['Silk Kurta Pyjama – Men', "Men's Ethnic", 'Manyavar', 3290, '6203'],
  ['Sherwani – Wedding Collection', "Men's Ethnic", 'Pothys Groom', 14800, '6203'],
  ['Nehru Jacket – Jute Silk', "Men's Ethnic", 'Pothys', 1850, '6203'],
  ['Formal Cotton Shirt – White', "Men's Formal", 'Peter England', 1199, '6205'],
  ['Linen Shirt – Sky Blue', "Men's Formal", 'Linen Club', 1899, '6205'],
  ['Formal Trousers – Charcoal', "Men's Formal", 'Raymond', 2199, '6203'],
  ['Kids Pattu Pavadai', 'Kids Wear', 'Pothys Kids', 1450, '6209'],
  ['Boys Kurta Set – Festive', 'Kids Wear', 'Pothys Kids', 990, '6209'],
  ['Girls Party Frock', 'Kids Wear', 'Hopscotch', 1290, '6209'],
  ['Pure Cotton Veshti – Gold Border', 'Dhotis & Veshtis', 'Ramraj', 650, '5208'],
  ['Silk Dhoti with Angavastram', 'Dhotis & Veshtis', 'Ramraj', 2800, '5007'],
  ['Colour Dhoti – Velcro', 'Dhotis & Veshtis', 'MCR', 480, '5208'],
  ['Cotton Double Bedsheet Set', 'Home Textiles', 'Bombay Dyeing', 1490, '6302'],
  ['Bath Towel – Premium Cotton', 'Home Textiles', 'Welspun', 450, '6302'],
  ['Silk Cushion Covers (Set of 5)', 'Home Textiles', 'Pothys Home', 1150, '6304'],
  ['Silk Stole – Handwoven', 'Accessories', 'Pothys', 690, '6214'],
  ['Embroidered Potli Bag', 'Accessories', 'Pothys', 540, '4202'],
  ['Blouse Piece – Brocade', 'Accessories', 'Pothys', 380, '5007'],
];

const FIRST = ['Lakshmi', 'Priya', 'Divya', 'Meenakshi', 'Anitha', 'Kavitha', 'Revathi', 'Saranya', 'Bhuvana', 'Gayathri', 'Suresh', 'Murugan', 'Karthik', 'Senthil', 'Arun', 'Vignesh', 'Rajesh', 'Prakash', 'Deepa', 'Nithya', 'Jeya', 'Selvi', 'Ramesh', 'Ganesh', 'Shalini', 'Harini', 'Sathish', 'Mahesh', 'Uma', 'Vasanthi'];
const LAST = ['Sundaram', 'Pillai', 'Nadar', 'Krishnan', 'Raman', 'Subramanian', 'Iyer', 'Selvan', 'Rajan', 'Chandran'];
const AREAS = ['Nagercoil', 'Vadasery', 'Kottar', 'Marthandam', 'Thuckalay', 'Colachel', 'Kanyakumari', 'Suchindram', 'Eraniel', 'Asaripallam'];

async function main() {
  await connectDB();
  console.log('Clearing database…');
  // Empty each collection rather than dropping the database, so a least-privilege
  // (readWrite) user on a hosted cluster can reseed too.
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).deleteMany({})));
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
  const settings = await getSettings();
  settings.defaultDueDays = 15;
  await settings.save();

  const staff = [
    { name: 'Arun Prakash', username: 'admin', email: 'admin@pothys.local', role: 'admin', password: 'Admin@123' },
    { name: 'Meena Rajan', username: 'meena', email: 'meena@pothys.local', role: 'manager', password: 'Manager@123' },
    { name: 'Ravi Kumar', username: 'ravi', email: 'ravi@pothys.local', role: 'cashier', password: 'Cashier@123' },
  ];
  const users = [];
  for (const s of staff) {
    const { password, ...rest } = s;
    const u = new User(rest);
    await u.setPassword(password);
    users.push(await u.save());
  }
  const [, manager, cashier] = users;

  const suppliers = await Supplier.insertMany([
    { name: 'Kanchi Silk Weavers Co-op', contactPerson: 'S. Natarajan', phone: '9443012345', city: 'Kanchipuram', gstin: '33AABCK1234F1Z2', paymentTermsDays: 45 },
    { name: 'Karaikudi Handloom House', contactPerson: 'M. Alagappan', phone: '9443098765', city: 'Karaikudi', gstin: '33AACFK5678G1Z9', paymentTermsDays: 30 },
    { name: 'Ramraj Cotton Distributors', contactPerson: 'P. Senthil', phone: '9842011122', city: 'Tiruppur', gstin: '33AAACR9012H1Z4', paymentTermsDays: 30 },
    { name: 'Varanasi Brocade Traders', contactPerson: 'Anil Gupta', phone: '9415033344', city: 'Varanasi', gstin: '09AAGFV3456J1Z1', paymentTermsDays: 60 },
    { name: 'Southern Home Textiles', contactPerson: 'R. Joseph', phone: '9487055566', city: 'Karur', gstin: '33AADFS7890K1Z7', paymentTermsDays: 21 },
  ]);

  const products = await Product.insertMany(
    CATALOGUE.map(([name, category, brand, price, hsn], i) => ({
      name, category, brand, price, hsnCode: hsn,
      sku: `PTH-${String(i + 1).padStart(4, '0')}`,
      barcode: String(8901234500000 + i * 7),
      costPrice: round2(price * 0.62),
      taxRate: gstFor(price),
      stock: price > 10000 ? int(40, 70) : int(150, 260),
      reorderLevel: price > 10000 ? 3 : 10,
      description: `${name} from our ${category.toLowerCase()} collection.`,
    })),
  );

  const customers = [];
  const used = new Set();
  for (let i = 0; i < 48; i++) {
    let name;
    do name = `${pick(FIRST)} ${pick(LAST)}`; while (used.has(name));
    used.add(name);
    const city = pick(AREAS);
    customers.push({
      name,
      mobile: `9${String(400000000 + i * 1234567).slice(0, 9)}`,
      email: rand() < 0.5 ? `${name.split(' ')[0].toLowerCase()}${i}@example.com` : '',
      city,
      address: `${int(1, 220)}, ${pick(['Main Road', 'Temple Street', 'Market Road', 'Church Street', 'Beach Road'])}, ${city}`,
    });
  }
  customers.unshift({ name: 'Walk-in Customer', mobile: '9000000000', city: 'Nagercoil', notes: 'Default counter customer' });
  const savedCustomers = await Customer.insertMany(customers);

  console.log('Generating sales history…');
  const DAYS = 120;
  const today = startOfDay();
  const popular = products.filter((p) => p.price < 5000);
  let count = 0;
  for (let d = DAYS - 1; d >= 0; d--) {
    const day = addDays(today, -d);
    const weekend = [0, 6].includes(new Date(day.getTime() + 5.5 * 3600000).getUTCDay());
    const bills = int(2, weekend ? 9 : 6) + (d < 30 ? 1 : 0);
    for (let b = 0; b < bills; b++) {
      const when = new Date(day.getTime() + int(10, 20) * 3600000 + int(0, 59) * 60000);
      if (d === 0 && when > new Date()) continue;
      const customer = rand() < 0.25 ? savedCustomers[0] : pick(savedCustomers.slice(1));
      const n = int(1, 3);
      const chosen = new Set();
      while (chosen.size < n) chosen.add(rand() < 0.85 ? pick(popular) : pick(products));
      const items = [...chosen].map((p) => ({
        productId: String(p._id),
        quantity: p.price > 10000 ? 1 : int(1, 3),
        discount: rand() < 0.2 ? round2(p.price * 0.05) : 0,
      }));
      const user = rand() < 0.7 ? cashier : manager;
      // Most bills are paid at the counter; some are on credit or part-paid.
      const r = rand();
      const mode = customer === savedCustomers[0] || r < 0.85 ? 'full' : r < 0.93 ? 'partial' : 'credit';
      const method = pick(['upi', 'upi', 'upi', 'cash', 'cash', 'card']);
      try {
        // Bills paid in full are settled at the counter, as part of creating the invoice.
        const grandTotal = computeTotals(
          [...chosen].map((p, i) => ({ name: p.name, quantity: items[i].quantity, unitPrice: p.price, discount: items[i].discount, taxRate: p.taxRate })),
          'intra',
        ).grandTotal;
        const inv = await createInvoice(
          { customerId: String(customer._id), items, invoiceDate: when.toISOString(), taxType: 'intra', notes: '', ...(mode === 'full' ? { payment: { amount: grandTotal, method } } : {}) },
          user,
        );
        if (mode === 'partial') {
          await recordPayment({ invoiceId: String(inv._id), amount: Math.round(inv.grandTotal * 0.5), method, paidAt: when.toISOString() }, user);
          if (d > 14 && rand() < 0.85) {
            await recordPayment({ invoiceId: String(inv._id), amount: round2(inv.grandTotal - Math.round(inv.grandTotal * 0.5)), method: 'upi', paidAt: addDays(when, int(3, 15)).toISOString() }, user);
          }
        } else if (mode === 'credit' && d > 20 && rand() < 0.85) {
          await recordPayment({ invoiceId: String(inv._id), amount: inv.grandTotal, method: 'bank', paidAt: addDays(when, int(5, 20)).toISOString() }, user);
        }
        if (rand() < 0.03 && d > 2) {
          const line = inv.items[0];
          await createReturn({ invoiceId: String(inv._id), reason: pick(['size_issue', 'defective', 'customer_request']), refundMethod: 'cash', items: [{ lineId: String(line._id), quantity: 1 }] }, manager);
        }
        count++;
      } catch (e) {
        if (e.status !== 409) throw e; // out of stock on a busy day: skip that bill
      }
    }
  }

  // A cancelled bill, purchase orders in each state, and a couple of low-stock items for the dashboard.
  const toCancel = await createInvoice({ customerId: String(savedCustomers[3]._id), items: [{ productId: String(products[13]._id), quantity: 1 }], taxType: 'intra' }, cashier);
  await cancelInvoice(String(toCancel._id), manager);

  for (const [supplier, lines, status, ago] of [
    [suppliers[0], [[0, 6, 11500], [1, 4, 15400]], 'received', 40],
    [suppliers[1], [[5, 40, 900], [6, 30, 1170]], 'received', 18],
    [suppliers[2], [[27, 80, 400], [29, 100, 300]], 'pending', 3],
    [suppliers[3], [[11, 5, 6100]], 'pending', 1],
    [suppliers[4], [[30, 20, 920]], 'cancelled', 12],
  ]) {
    const items = lines.map(([pi, quantity, unitCost]) => ({
      product: products[pi]._id, name: products[pi].name, sku: products[pi].sku, quantity, unitCost, lineTotal: quantity * unitCost,
    }));
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const orderDate = addDays(today, -ago);
    const po = await PurchaseOrder.create({
      poNumber: await nextNumber('PO', orderDate), supplier: supplier._id, orderDate, expectedDate: addDays(orderDate, 7),
      items, subtotal, taxTotal: round2(subtotal * 0.05), total: round2(subtotal * 1.05), status, createdBy: manager._id,
      receivedAt: status === 'received' ? addDays(orderDate, 6) : undefined,
    });
    if (status === 'received') {
      for (const i of po.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } });
    }
  }
  // A few manual stock corrections so the audit trail has history.
  for (const [pi, change, reason, notes, ago] of [
    [2, -1, 'damage', 'Zari snag found while folding for display', 26],
    [9, 2, 'correction', 'Monthly shelf count was higher than system', 15],
    [21, -1, 'theft', 'Missing after weekend rush', 9],
    [30, -3, 'return_to_supplier', 'Uneven dye — sent back to mill', 4],
  ]) {
    const before = await Product.findOneAndUpdate({ _id: products[pi]._id }, { $inc: { stock: change } }, { returnDocument: 'before' });
    const at = addDays(today, -ago);
    await StockAdjustment.create({
      adjustmentNumber: await nextNumber('ADJ', at), product: before._id, productName: before.name, change,
      previousStock: before.stock, newStock: before.stock + change, reason, notes, adjustedBy: manager._id, createdAt: at, updatedAt: at,
    });
  }
  await Product.updateOne({ _id: products[16]._id }, { stock: 2 });
  await Product.updateOne({ _id: products[34]._id }, { stock: 6 });
  await Product.updateOne({ _id: products[7]._id }, { stock: 4 });

  console.log(`Seeded ${products.length} products, ${savedCustomers.length} customers, ${suppliers.length} suppliers and ${count} invoices.`);
  console.log('Sign in with admin / Admin@123, meena / Manager@123 or ravi / Cashier@123');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
