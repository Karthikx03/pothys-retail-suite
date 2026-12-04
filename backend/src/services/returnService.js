import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import SalesReturn from '../models/SalesReturn.js';
import { nextNumber } from '../models/Counter.js';
import { logActivity } from '../models/ActivityLog.js';
import { round2, inr } from '../utils/money.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { putBackStock } from './stock.js';
import { statusFor } from './invoiceService.js';

/**
 * Process a return against an invoice: restock items, reduce what the customer owes,
 * and refund cash only for the part they had already paid beyond the new net total.
 */
export async function createReturn(input, user) {
  const invoice = await Invoice.findById(input.invoiceId).populate('customer', 'name');
  if (!invoice) throw notFound('Invoice');
  if (invoice.status === 'cancelled') throw conflict('Cannot return items from a cancelled invoice');

  const seen = new Set();
  const lines = input.items.map((r) => {
    if (seen.has(r.lineId)) throw badRequest('Each invoice line can appear only once per return');
    seen.add(r.lineId);
    const line = invoice.items.id(r.lineId);
    if (!line) throw badRequest('Returned item is not on this invoice');
    const available = line.quantity - line.returnedQty;
    if (r.quantity > available) throw badRequest(`Only ${available} of "${line.name}" can still be returned`);
    return { line, quantity: r.quantity, amount: round2((line.lineTotal / line.quantity) * r.quantity) };
  });

  const totalAmount = round2(lines.reduce((s, l) => s + l.amount, 0));
  const newNet = round2(invoice.grandTotal - invoice.amountReturned - totalAmount);
  const refundedAmount = round2(Math.min(totalAmount, Math.max(0, invoice.amountPaid - Math.max(0, newNet))));

  for (const l of lines) l.line.returnedQty += l.quantity;
  invoice.amountReturned = round2(invoice.amountReturned + totalAmount);
  invoice.amountPaid = round2(invoice.amountPaid - refundedAmount);
  invoice.status = statusFor(invoice);
  await invoice.save();

  await putBackStock(lines.map((l) => ({ productId: l.line.product, quantity: l.quantity })));
  await Customer.updateOne(
    { _id: invoice.customer._id },
    { $inc: { totalBilled: -totalAmount, totalPaid: -refundedAmount } },
  );

  const doc = await SalesReturn.create({
    returnNumber: await nextNumber('RET'),
    invoice: invoice._id,
    customer: invoice.customer._id,
    items: lines.map((l) => ({ lineId: l.line._id, product: l.line.product, name: l.line.name, quantity: l.quantity, amount: l.amount })),
    reason: input.reason,
    refundMethod: input.refundMethod,
    totalAmount,
    refundedAmount,
    notes: input.notes || '',
    processedBy: user._id,
  });
  logActivity(user, 'return.create', 'return', doc._id, `Processed return ${doc.returnNumber} on ${invoice.invoiceNumber} (${inr(totalAmount)})`);
  return doc;
}
