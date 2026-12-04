import Invoice from '../models/Invoice.js';
import Product from '../models/Product.js';
import Customer, { WALK_IN_MOBILE } from '../models/Customer.js';
import Payment from '../models/Payment.js';
import { nextNumber } from '../models/Counter.js';
import { getSettings } from '../models/Settings.js';
import { logActivity } from '../models/ActivityLog.js';
import { round2, inr, METHOD_NAMES } from '../utils/money.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { takeStock, putBackStock } from './stock.js';

/** Pure calculation of invoice lines and totals (GST split per tax type). */
export function computeTotals(lines, taxType = 'intra') {
  let subtotal = 0;
  let discountTotal = 0;
  let taxableTotal = 0;
  let taxTotal = 0;
  const items = lines.map((l) => {
    const gross = round2(l.quantity * l.unitPrice);
    if (l.discount > gross) throw badRequest(`Discount on "${l.name}" cannot exceed the line amount`);
    const taxableValue = round2(gross - l.discount);
    const taxAmount = round2((taxableValue * l.taxRate) / 100);
    subtotal += gross;
    discountTotal += l.discount;
    taxableTotal += taxableValue;
    taxTotal += taxAmount;
    return { ...l, taxableValue, taxAmount, lineTotal: round2(taxableValue + taxAmount) };
  });
  taxTotal = round2(taxTotal);
  const exact = round2(taxableTotal + taxTotal);
  const grandTotal = Math.round(exact);
  const cgst = taxType === 'intra' ? round2(taxTotal / 2) : 0;
  return {
    items,
    subtotal: round2(subtotal),
    discountTotal: round2(discountTotal),
    taxableTotal: round2(taxableTotal),
    taxTotal,
    cgst,
    sgst: taxType === 'intra' ? round2(taxTotal - cgst) : 0,
    igst: taxType === 'inter' ? taxTotal : 0,
    roundOff: round2(grandTotal - exact),
    grandTotal,
  };
}

export function statusFor(inv) {
  if (inv.status === 'cancelled') return 'cancelled';
  const net = round2(inv.grandTotal - inv.amountReturned);
  if (round2(net - inv.amountPaid) <= 0) return 'paid';
  return inv.amountPaid > 0 ? 'partial' : 'unpaid';
}

export async function createInvoice(input, user) {
  const customer = await Customer.findById(input.customerId);
  if (!customer) throw notFound('Customer');

  const ids = input.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) throw badRequest('Each product can appear only once per invoice; adjust the quantity instead');
  const products = await Product.find({ _id: { $in: ids }, isActive: true });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = input.items.map((i) => {
    const p = byId.get(i.productId);
    if (!p) throw badRequest('One of the selected products is unavailable');
    return {
      product: p._id,
      name: p.name,
      sku: p.sku,
      hsnCode: p.hsnCode,
      quantity: i.quantity,
      unitPrice: i.unitPrice ?? p.price,
      discount: i.discount ?? 0,
      taxRate: p.taxRate,
    };
  });

  const totals = computeTotals(lines, input.taxType);
  const initialPayment = input.payment?.amount ? round2(input.payment.amount) : 0;
  if (initialPayment > totals.grandTotal) throw badRequest('Payment cannot be more than the invoice total');
  if (customer.mobile === WALK_IN_MOBILE && initialPayment < totals.grandTotal) {
    throw badRequest('Walk-in sales must be paid in full; pick or add the customer to sell on credit');
  }

  const settings = await getSettings();
  const stockLines = lines.map((l) => ({ productId: l.product, quantity: l.quantity, name: l.name }));
  await takeStock(stockLines);

  let invoice;
  try {
    const invoiceDate = input.invoiceDate ? new Date(input.invoiceDate) : new Date();
    const dueDate = input.dueDate
      ? new Date(input.dueDate)
      : new Date(invoiceDate.getTime() + settings.defaultDueDays * 86400000);
    invoice = await Invoice.create({
      ...totals,
      invoiceNumber: await nextNumber(settings.invoicePrefix || 'INV', invoiceDate),
      invoiceDate,
      dueDate,
      customer: customer._id,
      taxType: input.taxType,
      notes: input.notes,
      createdBy: user._id,
    });
  } catch (err) {
    await putBackStock(stockLines);
    throw err;
  }

  const points = customer.mobile === WALK_IN_MOBILE ? 0 : Math.floor((invoice.grandTotal / 100) * settings.loyaltyPointsPerHundred);
  if (points) await Invoice.updateOne({ _id: invoice._id }, { loyaltyPoints: points });
  await Customer.updateOne({ _id: customer._id }, { $inc: { totalBilled: invoice.grandTotal, loyaltyPoints: points } });
  logActivity(user, 'invoice.create', 'invoice', invoice._id, `Created invoice ${invoice.invoiceNumber} for ${customer.name} (${inr(invoice.grandTotal)})`);

  if (initialPayment > 0) {
    await recordPayment(
      { invoiceId: String(invoice._id), amount: initialPayment, method: input.payment.method, reference: input.payment.reference, paidAt: invoice.invoiceDate.toISOString() },
      user,
    );
  }
  return Invoice.findById(invoice._id).populate('customer');
}

export async function recordPayment(input, user) {
  const invoice = await Invoice.findById(input.invoiceId);
  if (!invoice) throw notFound('Invoice');
  if (invoice.status === 'cancelled') throw conflict('Cannot record a payment on a cancelled invoice');
  const amount = round2(input.amount);
  if (amount <= 0) throw badRequest('Amount must be greater than zero');
  if (amount > invoice.balance) throw badRequest(`Amount exceeds the balance due of ₹${invoice.balance}`);

  // Conditional increment guards against two cashiers paying the same balance at once.
  const updated = await Invoice.findOneAndUpdate(
    { _id: invoice._id, amountPaid: invoice.amountPaid, status: { $ne: 'cancelled' } },
    { $inc: { amountPaid: amount } },
    { returnDocument: 'after' },
  );
  if (!updated) throw conflict('Invoice changed while recording the payment, please retry');
  updated.status = statusFor(updated);
  await updated.save();

  const payment = await Payment.create({
    paymentNumber: await nextNumber('PAY'),
    invoice: invoice._id,
    customer: invoice.customer,
    amount,
    method: input.method,
    reference: input.reference || '',
    paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
    notes: input.notes || '',
    receivedBy: user._id,
  });
  await Customer.updateOne({ _id: invoice.customer }, { $inc: { totalPaid: amount } });
  logActivity(user, 'payment.create', 'payment', payment._id, `Received ${inr(amount)} by ${METHOD_NAMES[input.method]} for ${invoice.invoiceNumber}`);
  return payment;
}

export async function deletePayment(id, user) {
  const payment = await Payment.findById(id);
  if (!payment) throw notFound('Payment');
  const invoice = await Invoice.findById(payment.invoice);
  if (invoice) {
    invoice.amountPaid = round2(Math.max(0, invoice.amountPaid - payment.amount));
    invoice.status = statusFor(invoice);
    await invoice.save();
  }
  await Customer.updateOne({ _id: payment.customer }, { $inc: { totalPaid: -payment.amount } });
  await payment.deleteOne();
  logActivity(user, 'payment.delete', 'payment', id, `Voided payment ${payment.paymentNumber} of ${inr(payment.amount)}`);
}

export async function cancelInvoice(id, user) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw notFound('Invoice');
  if (invoice.status === 'cancelled') throw conflict('Invoice is already cancelled');
  if (invoice.amountPaid > 0) throw conflict('Void the payments on this invoice before cancelling it');
  if (invoice.amountReturned > 0) throw conflict('Invoices with returns cannot be cancelled');

  await putBackStock(invoice.items.map((l) => ({ productId: l.product, quantity: l.quantity })));
  invoice.status = 'cancelled';
  await invoice.save();
  await Customer.updateOne({ _id: invoice.customer }, { $inc: { totalBilled: -invoice.grandTotal, loyaltyPoints: -(invoice.loyaltyPoints ?? 0) } });
  logActivity(user, 'invoice.cancel', 'invoice', invoice._id, `Cancelled invoice ${invoice.invoiceNumber}`);
  return invoice;
}
