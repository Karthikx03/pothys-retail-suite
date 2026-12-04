import { Router } from 'express';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import ActivityLog from '../models/ActivityLog.js';
import { requireRole } from '../middleware/auth.js';
import { round2 } from '../utils/money.js';
import { TZ, addDays, dayKey, parseRange, rangeMatch, startOfDay, startOfMonth, addMonths } from '../utils/dates.js';

const router = Router();
const LIVE = { status: { $ne: 'cancelled' } };
const netExpr = { $subtract: ['$grandTotal', '$amountReturned'] };

async function sumInvoices(match) {
  const [r] = await Invoice.aggregate([
    { $match: { ...LIVE, ...match } },
    { $group: { _id: null, revenue: { $sum: netExpr }, count: { $sum: 1 } } },
  ]);
  return { revenue: round2(r?.revenue ?? 0), count: r?.count ?? 0 };
}

router.get('/dashboard', async (_req, res) => {
  const today = startOfDay();
  const monthStart = startOfMonth();
  const prevMonthStart = addMonths(monthStart, -1);
  const now = new Date();

  const [todayStats, monthStats, prevMonthStats, collectedToday, dues, overdue, customers, lowStock, inventory, recentInvoices, lowStockItems, activity] =
    await Promise.all([
      sumInvoices({ invoiceDate: { $gte: today } }),
      sumInvoices({ invoiceDate: { $gte: monthStart } }),
      // Same number of elapsed days last month, for a fair growth comparison
      sumInvoices({ invoiceDate: { $gte: prevMonthStart, $lt: new Date(prevMonthStart.getTime() + (now - monthStart)) } }),
      Payment.aggregate([{ $match: { paidAt: { $gte: today } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Invoice.aggregate([
        { $match: { status: { $in: ['unpaid', 'partial'] } } },
        { $group: { _id: null, total: { $sum: { $subtract: [netExpr, '$amountPaid'] } }, count: { $sum: 1 } } },
      ]),
      Invoice.countDocuments({ status: { $in: ['unpaid', 'partial'] }, dueDate: { $lt: now } }),
      Customer.countDocuments(),
      Product.countDocuments({ isActive: true, $expr: { $lte: ['$stock', '$reorderLevel'] } }),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: null, units: { $sum: '$stock' }, value: { $sum: { $multiply: ['$stock', '$costPrice'] } } } },
      ]),
      Invoice.find().sort({ invoiceDate: -1, createdAt: -1 }).limit(6).populate('customer', 'name mobile'),
      Product.find({ isActive: true, $expr: { $lte: ['$stock', '$reorderLevel'] } }).sort({ stock: 1 }).limit(6),
      ActivityLog.find({ action: { $not: /^auth\./ } }).sort({ createdAt: -1 }).limit(8),
    ]);

  const growth = prevMonthStats.revenue > 0 ? round2(((monthStats.revenue - prevMonthStats.revenue) / prevMonthStats.revenue) * 100) : null;

  res.json({
    today: { revenue: todayStats.revenue, invoices: todayStats.count, collected: round2(collectedToday[0]?.total ?? 0) },
    month: { revenue: monthStats.revenue, invoices: monthStats.count, growth, averageBill: monthStats.count ? round2(monthStats.revenue / monthStats.count) : 0 },
    receivables: { outstanding: round2(dues[0]?.total ?? 0), openInvoices: dues[0]?.count ?? 0, overdueInvoices: overdue },
    customers,
    inventory: { lowStock, units: inventory[0]?.units ?? 0, value: round2(inventory[0]?.value ?? 0) },
    recentInvoices,
    lowStockItems,
    activity,
  });
});

router.get('/sales-trend', async (req, res) => {
  // Either an explicit ?from=&to= range (reports page) or the last N days (dashboard).
  let from;
  let days;
  const range = parseRange(req.query);
  if (range.from) {
    from = range.from;
    days = Math.min(366, Math.max(1, Math.round(((range.to ?? addDays(startOfDay(), 1)) - from) / 86_400_000)));
  } else {
    days = Math.min(365, Math.max(7, parseInt(req.query.days, 10) || 30));
    from = addDays(startOfDay(), -(days - 1));
  }
  const until = addDays(from, days);
  const [sales, collections] = await Promise.all([
    Invoice.aggregate([
      { $match: { ...LIVE, invoiceDate: { $gte: from, $lt: until } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$invoiceDate', timezone: TZ } }, revenue: { $sum: netExpr }, invoices: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { paidAt: { $gte: from, $lt: until } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt', timezone: TZ } }, collected: { $sum: '$amount' } } },
    ]),
  ]);
  const s = new Map(sales.map((r) => [r._id, r]));
  const c = new Map(collections.map((r) => [r._id, r.collected]));
  const data = Array.from({ length: days }, (_, i) => {
    const key = dayKey(addDays(from, i));
    return { date: key, revenue: round2(s.get(key)?.revenue ?? 0), invoices: s.get(key)?.invoices ?? 0, collected: round2(c.get(key) ?? 0) };
  });
  res.json({ data });
});

/** Shared pipeline: unwind sold lines (net of returns) within a date range. */
const soldLines = (range) => [
  { $match: { ...LIVE, ...rangeMatch('invoiceDate', range) } },
  { $unwind: '$items' },
  {
    $set: {
      netQty: { $subtract: ['$items.quantity', '$items.returnedQty'] },
      netAmount: { $multiply: [{ $divide: ['$items.lineTotal', '$items.quantity'] }, { $subtract: ['$items.quantity', '$items.returnedQty'] }] },
    },
  },
  { $match: { netQty: { $gt: 0 } } },
];

router.get('/category-sales', requireRole('manager'), async (req, res) => {
  const rows = await Invoice.aggregate([
    ...soldLines(parseRange(req.query, 30)),
    { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'p' } },
    { $group: { _id: { $ifNull: [{ $first: '$p.category' }, 'Other'] }, revenue: { $sum: '$netAmount' }, units: { $sum: '$netQty' } } },
    { $sort: { revenue: -1 } },
  ]);
  res.json({ data: rows.map((r) => ({ category: r._id, revenue: round2(r.revenue), units: r.units })) });
});

router.get('/top-products', requireRole('manager'), async (req, res) => {
  const limit = Math.min(50, parseInt(req.query.limit, 10) || 10);
  const rows = await Invoice.aggregate([
    ...soldLines(parseRange(req.query, 30)),
    { $group: { _id: '$items.product', name: { $first: '$items.name' }, sku: { $first: '$items.sku' }, units: { $sum: '$netQty' }, revenue: { $sum: '$netAmount' } } },
    { $sort: { revenue: -1 } },
    { $limit: limit },
  ]);
  res.json({ data: rows.map((r) => ({ productId: r._id, name: r.name, sku: r.sku, units: r.units, revenue: round2(r.revenue) })) });
});

router.get('/top-customers', requireRole('manager'), async (req, res) => {
  const limit = Math.min(50, parseInt(req.query.limit, 10) || 10);
  const rows = await Invoice.aggregate([
    { $match: { ...LIVE, ...rangeMatch('invoiceDate', parseRange(req.query, 30)) } },
    { $group: { _id: '$customer', revenue: { $sum: netExpr }, invoices: { $sum: 1 } } },
    { $sort: { revenue: -1 } },
    { $limit: limit },
    { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'c' } },
  ]);
  res.json({
    data: rows.map((r) => ({ customerId: r._id, name: r.c[0]?.name ?? 'Unknown', mobile: r.c[0]?.mobile ?? '', invoices: r.invoices, revenue: round2(r.revenue) })),
  });
});

router.get('/payment-methods', requireRole('manager'), async (req, res) => {
  const rows = await Payment.aggregate([
    { $match: rangeMatch('paidAt', parseRange(req.query, 30)) },
    { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  res.json({ data: rows.map((r) => ({ method: r._id, total: round2(r.total), count: r.count })) });
});

router.get('/gst', requireRole('manager'), async (req, res) => {
  const range = parseRange(req.query, 30);
  const rows = await Invoice.aggregate([
    { $match: { ...LIVE, ...rangeMatch('invoiceDate', range) } },
    { $unwind: '$items' },
    {
      $group: {
        _id: { rate: '$items.taxRate', hsn: '$items.hsnCode', type: '$taxType' },
        taxable: { $sum: '$items.taxableValue' },
        tax: { $sum: '$items.taxAmount' },
        units: { $sum: '$items.quantity' },
      },
    },
  ]);
  const byRate = new Map();
  const byHsn = new Map();
  for (const r of rows) {
    const { rate, hsn, type } = r._id;
    const a = byRate.get(rate) ?? { rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    a.taxable += r.taxable;
    if (type === 'inter') a.igst += r.tax;
    else { a.cgst += r.tax / 2; a.sgst += r.tax / 2; }
    byRate.set(rate, a);
    const hk = hsn || '—';
    const h = byHsn.get(hk) ?? { hsn: hk, units: 0, taxable: 0, tax: 0 };
    h.units += r.units; h.taxable += r.taxable; h.tax += r.tax;
    byHsn.set(hk, h);
  }
  const rates = [...byRate.values()].sort((a, b) => a.rate - b.rate).map((r) => ({
    rate: r.rate, taxable: round2(r.taxable), cgst: round2(r.cgst), sgst: round2(r.sgst), igst: round2(r.igst), totalTax: round2(r.cgst + r.sgst + r.igst),
  }));
  const totals = rates.reduce((t, r) => ({ taxable: t.taxable + r.taxable, cgst: t.cgst + r.cgst, sgst: t.sgst + r.sgst, igst: t.igst + r.igst }), { taxable: 0, cgst: 0, sgst: 0, igst: 0 });
  res.json({
    from: range.from, to: range.to,
    rates,
    hsn: [...byHsn.values()].map((h) => ({ ...h, taxable: round2(h.taxable), tax: round2(h.tax) })).sort((a, b) => b.taxable - a.taxable),
    totals: { taxable: round2(totals.taxable), cgst: round2(totals.cgst), sgst: round2(totals.sgst), igst: round2(totals.igst), totalTax: round2(totals.cgst + totals.sgst + totals.igst) },
  });
});

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

router.get('/sales-register.csv', requireRole('manager'), async (req, res) => {
  const range = parseRange(req.query, 30);
  const invoices = await Invoice.find({ ...rangeMatch('invoiceDate', range) }).sort({ invoiceDate: 1 }).populate('customer', 'name mobile gstin');
  const header = ['Invoice No', 'Date', 'Customer', 'Mobile', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Round Off', 'Grand Total', 'Returned', 'Paid', 'Balance', 'Status'];
  const lines = invoices.map((i) => [
    i.invoiceNumber, dayKey(i.invoiceDate), i.customer?.name, i.customer?.mobile, i.customer?.gstin,
    i.taxableTotal, i.cgst, i.sgst, i.igst, i.roundOff, i.grandTotal, i.amountReturned, i.amountPaid, i.balance, i.status,
  ].map(csvCell).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="sales-register-${dayKey(range.from ?? new Date())}.csv"`);
  res.send('﻿' + [header.join(','), ...lines].join('\n'));
});

export default router;
