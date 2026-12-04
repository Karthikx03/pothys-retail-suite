import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/db.js';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import { computeTotals } from '../src/services/invoiceService.js';

const app = createApp();
const tokens = {};
let customer;
let silk; // 18% GST product
let kurti; // 5% GST product

async function makeUser(username, role) {
  const u = new User({ name: username, username, email: `${username}@test.local`, role });
  await u.setPassword('Password@1');
  await u.save();
  const res = await request(app).post('/api/auth/login').send({ identifier: username, password: 'Password@1' });
  tokens[role] = res.body.token;
}

const as = (role) => ({ Authorization: `Bearer ${tokens[role]}` });

beforeAll(async () => {
  await connectDB(process.env.MONGODB_URI);
  await mongoose.connection.db.dropDatabase();
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
  await makeUser('boss', 'admin');
  await makeUser('mgr', 'manager');
  await makeUser('till', 'cashier');

  silk = (await request(app).post('/api/products').set(as('manager')).send({
    name: 'Kanchipuram Silk', sku: 'T-SILK', category: 'Silk Sarees', price: 10000, costPrice: 6000, taxRate: 18, stock: 5,
  })).body;
  kurti = (await request(app).post('/api/products').set(as('manager')).send({
    name: 'Cotton Kurti', sku: 'T-KURTI', category: 'Salwar & Kurtis', price: 799, taxRate: 5, stock: 20,
  })).body;
  customer = (await request(app).post('/api/customers').set(as('cashier')).send({ name: 'Lakshmi', mobile: '9876543210' })).body;
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await disconnectDB();
});

describe('auth', () => {
  it('rejects a wrong password with a clear message', async () => {
    const res = await request(app).post('/api/auth/login').send({ identifier: 'boss', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/incorrect/i);
  });

  it('requires a token for API routes', async () => {
    expect((await request(app).get('/api/customers')).status).toBe(401);
  });

  it('returns the signed-in user without the password hash', async () => {
    const res = await request(app).get('/api/auth/me').set(as('admin'));
    expect(res.body.user.username).toBe('boss');
    expect(res.body.user.passwordHash).toBeUndefined();
  });
});

describe('role-based access', () => {
  it('stops a cashier from creating products or viewing suppliers', async () => {
    const p = await request(app).post('/api/products').set(as('cashier')).send({ name: 'X', sku: 'X1', category: 'Other', price: 1, taxRate: 5 });
    expect(p.status).toBe(403);
    expect((await request(app).get('/api/suppliers').set(as('cashier'))).status).toBe(403);
  });

  it('lets only admins manage staff', async () => {
    expect((await request(app).get('/api/users').set(as('manager'))).status).toBe(403);
    expect((await request(app).get('/api/users').set(as('admin'))).status).toBe(200);
  });
});

describe('validation', () => {
  it('rejects an invalid mobile number', async () => {
    const res = await request(app).post('/api/customers').set(as('cashier')).send({ name: 'Bad', mobile: '12345' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/mobile/);
  });

  it('rejects a duplicate mobile number with 409', async () => {
    const res = await request(app).post('/api/customers').set(as('cashier')).send({ name: 'Dup', mobile: '9876543210' });
    expect(res.status).toBe(409);
  });

  it('rejects a non-GST tax slab', async () => {
    const res = await request(app).post('/api/products').set(as('manager')).send({ name: 'Odd', sku: 'ODD', category: 'Other', price: 10, taxRate: 7 });
    expect(res.status).toBe(400);
  });
});

describe('GST calculation', () => {
  it('splits tax into CGST/SGST, applies discounts and rounds the total', () => {
    const t = computeTotals([
      { name: 'a', quantity: 2, unitPrice: 799, discount: 0, taxRate: 5 },
      { name: 'b', quantity: 1, unitPrice: 10000, discount: 500, taxRate: 18 },
    ]);
    expect(t.subtotal).toBe(11598);
    expect(t.taxableTotal).toBe(11098);
    expect(t.taxTotal).toBe(79.9 + 1710);
    expect(t.cgst + t.sgst).toBeCloseTo(t.taxTotal, 2);
    expect(t.grandTotal).toBe(12888);
    expect(t.roundOff).toBe(0.1);
  });

  it('uses IGST for inter-state sales', () => {
    const t = computeTotals([{ name: 'a', quantity: 1, unitPrice: 1000, discount: 0, taxRate: 5 }], 'inter');
    expect(t.igst).toBe(50);
    expect(t.cgst).toBe(0);
  });
});

describe('invoice lifecycle', () => {
  let invoice;

  it('creates an invoice, takes stock and records an initial payment', async () => {
    const res = await request(app).post('/api/invoices').set(as('cashier')).send({
      customerId: customer.id,
      items: [{ productId: silk.id, quantity: 1 }, { productId: kurti.id, quantity: 2 }],
      payment: { amount: 5000, method: 'upi' },
    });
    expect(res.status).toBe(201);
    invoice = res.body;
    expect(invoice.invoiceNumber).toMatch(/^INV-\d{4}-0001$/);
    expect(invoice.grandTotal).toBe(13478); // 11800 + 1677.90 -> rounded
    expect(invoice.status).toBe('partial');
    expect(invoice.balance).toBe(8478);
    const p = await request(app).get(`/api/products/${silk.id}`).set(as('cashier'));
    expect(p.body.stock).toBe(4);
  });

  it('refuses to sell more than is in stock and leaves stock untouched', async () => {
    const res = await request(app).post('/api/invoices').set(as('cashier')).send({
      customerId: customer.id,
      items: [{ productId: kurti.id, quantity: 1 }, { productId: silk.id, quantity: 99 }],
    });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/left in stock/);
    const k = await request(app).get(`/api/products/${kurti.id}`).set(as('cashier'));
    expect(k.body.stock).toBe(18); // the kurti taken for the failed bill was put back
  });

  it('blocks payments larger than the balance', async () => {
    const res = await request(app).post('/api/payments').set(as('cashier')).send({ invoiceId: invoice.id, amount: 99999, method: 'cash' });
    expect(res.status).toBe(400);
  });

  it('marks the invoice paid once the balance is cleared and updates the customer ledger', async () => {
    const res = await request(app).post('/api/payments').set(as('cashier')).send({ invoiceId: invoice.id, amount: 8478, method: 'cash' });
    expect(res.status).toBe(201);
    const inv = await request(app).get(`/api/invoices/${invoice.id}`).set(as('cashier'));
    expect(inv.body.invoice.status).toBe('paid');
    expect(inv.body.payments).toHaveLength(2);
    const c = await request(app).get(`/api/customers/${customer.id}`).set(as('cashier'));
    expect(c.body.customer.outstanding).toBe(0);
    expect(c.body.customer.loyaltyPoints).toBe(134);
  });

  it('processes a return: restocks and refunds what was already paid', async () => {
    const kurtiLine = invoice.items.find((l) => l.sku === 'T-KURTI');
    const res = await request(app).post('/api/sales-returns').set(as('manager')).send({
      invoiceId: invoice.id, reason: 'size_issue', refundMethod: 'cash', items: [{ lineId: kurtiLine.id, quantity: 1 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.totalAmount).toBe(838.95);
    expect(res.body.refundedAmount).toBe(838.95);
    const k = await request(app).get(`/api/products/${kurti.id}`).set(as('cashier'));
    expect(k.body.stock).toBe(19);
    const again = await request(app).post('/api/sales-returns').set(as('manager')).send({
      invoiceId: invoice.id, reason: 'size_issue', refundMethod: 'cash', items: [{ lineId: kurtiLine.id, quantity: 2 }],
    });
    expect(again.status).toBe(400); // only one left to return
  });

  it('cancels an unpaid invoice and restores stock', async () => {
    const created = await request(app).post('/api/invoices').set(as('cashier')).send({ customerId: customer.id, items: [{ productId: silk.id, quantity: 2 }] });
    expect((await request(app).get(`/api/products/${silk.id}`).set(as('cashier'))).body.stock).toBe(2);
    expect((await request(app).post(`/api/invoices/${created.body.id}/cancel`).set(as('cashier'))).status).toBe(403);
    const res = await request(app).post(`/api/invoices/${created.body.id}/cancel`).set(as('manager'));
    expect(res.body.status).toBe('cancelled');
    expect((await request(app).get(`/api/products/${silk.id}`).set(as('cashier'))).body.stock).toBe(4);
  });

  it('reverses exactly the loyalty points the cancelled bill earned', async () => {
    const before = (await request(app).get(`/api/customers/${customer.id}`).set(as('cashier'))).body.customer.loyaltyPoints;
    const created = await request(app).post('/api/invoices').set(as('cashier')).send({ customerId: customer.id, items: [{ productId: kurti.id, quantity: 3 }] });
    const earned = (await request(app).get(`/api/customers/${customer.id}`).set(as('cashier'))).body.customer.loyaltyPoints - before;
    expect(earned).toBe(Math.floor(created.body.grandTotal / 100));
    await request(app).post(`/api/invoices/${created.body.id}/cancel`).set(as('manager'));
    expect((await request(app).get(`/api/customers/${customer.id}`).set(as('cashier'))).body.customer.loyaltyPoints).toBe(before);
  });

  it('keeps walk-in sales paid in full and without loyalty points', async () => {
    const dhoti = (await request(app).post('/api/products').set(as('manager')).send({ name: 'Cotton Dhoti', sku: 'T-DHOTI', category: 'Dhotis & Veshtis', price: 799, taxRate: 5, stock: 5 })).body;
    const walkIn = (await request(app).post('/api/customers').set(as('cashier')).send({ name: 'Walk-in Customer', mobile: '9000000000' })).body;
    const credit = await request(app).post('/api/invoices').set(as('cashier')).send({ customerId: walkIn.id, items: [{ productId: dhoti.id, quantity: 1 }] });
    expect(credit.status).toBe(400);
    expect(credit.body.message).toMatch(/paid in full/i);
    const paid = await request(app).post('/api/invoices').set(as('cashier')).send({
      customerId: walkIn.id, items: [{ productId: dhoti.id, quantity: 1 }], payment: { amount: 839, method: 'upi' },
    });
    expect(paid.status).toBe(201);
    expect(paid.body.status).toBe('paid');
    expect((await request(app).get(`/api/customers/${walkIn.id}`).set(as('cashier'))).body.customer.loyaltyPoints).toBe(0);
  });
});

describe('purchasing and stock', () => {
  it('receives a purchase order exactly once', async () => {
    const supplier = (await request(app).post('/api/suppliers').set(as('manager')).send({ name: 'Kanchi Co-op', phone: '9443012345' })).body;
    const po = (await request(app).post('/api/purchase-orders').set(as('manager')).send({
      supplierId: supplier.id, items: [{ productId: kurti.id, quantity: 10, unitCost: 450 }],
    })).body;
    expect(po.total).toBe(4500);
    expect((await request(app).post(`/api/purchase-orders/${po.id}/receive`).set(as('manager'))).status).toBe(200);
    expect((await request(app).post(`/api/purchase-orders/${po.id}/receive`).set(as('manager'))).status).toBe(409);
    expect((await request(app).get(`/api/products/${kurti.id}`).set(as('cashier'))).body.stock).toBe(29);
  });

  it('does not let an adjustment take stock below zero', async () => {
    const res = await request(app).post('/api/stock-adjustments').set(as('manager')).send({ productId: silk.id, change: -50, reason: 'damage' });
    expect(res.status).toBe(400);
    const ok = await request(app).post('/api/stock-adjustments').set(as('manager')).send({ productId: silk.id, change: -1, reason: 'damage' });
    expect(ok.body.newStock).toBe(3);
  });

  it('archives a product with stock history instead of deleting it, and deletes an untouched one', async () => {
    const make = async (sku) =>
      (await request(app).post('/api/products').set(as('manager')).send({ name: `Test ${sku}`, sku, category: 'Shawls', price: 500, taxRate: 5, stock: 5 })).body;
    const used = await make('T-SHAWL-1');
    await request(app).post('/api/stock-adjustments').set(as('manager')).send({ productId: used.id, change: -1, reason: 'damage' });
    const archived = await request(app).delete(`/api/products/${used.id}`).set(as('manager'));
    expect(archived.body.archived).toBe(true);
    expect((await request(app).get(`/api/products/${used.id}`).set(as('manager'))).body.isActive).toBe(false);

    const fresh = await make('T-SHAWL-2');
    expect((await request(app).delete(`/api/products/${fresh.id}`).set(as('manager'))).status).toBe(204);
    expect((await request(app).get(`/api/products/${fresh.id}`).set(as('manager'))).status).toBe(404);
  });
});

describe('reports', () => {
  it('builds the dashboard', async () => {
    const res = await request(app).get('/api/reports/dashboard').set(as('cashier'));
    expect(res.status).toBe(200);
    expect(res.body.today.invoices).toBe(2); // the first sale and the walk-in sale; cancelled bills are excluded
    expect(res.body.receivables.outstanding).toBe(0);
  });

  it('exports a CSV sales register', async () => {
    const res = await request(app).get('/api/reports/sales-register.csv').set(as('manager'));
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain('INV-');
  });

  it('summarises GST by rate', async () => {
    const res = await request(app).get('/api/reports/gst').set(as('manager'));
    expect(res.body.rates.map((r) => r.rate)).toEqual([5, 18]);
  });
});
