export interface DraftLine {
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Mirrors backend/src/services/invoiceService.js computeTotals so the POS preview matches the bill. */
export function computeTotals(lines: DraftLine[], taxType: "intra" | "inter") {
  let subtotal = 0, discountTotal = 0, taxableTotal = 0, taxTotal = 0;
  for (const l of lines) {
    const gross = r2(l.quantity * l.unitPrice);
    const discount = Math.min(l.discount || 0, gross);
    const taxable = r2(gross - discount);
    const tax = r2((taxable * l.taxRate) / 100);
    subtotal += gross;
    discountTotal += discount;
    taxableTotal += taxable;
    taxTotal += tax;
  }
  subtotal = r2(subtotal);
  discountTotal = r2(discountTotal);
  taxableTotal = r2(taxableTotal);
  taxTotal = r2(taxTotal);
  const cgst = taxType === "intra" ? r2(taxTotal / 2) : 0;
  const sgst = taxType === "intra" ? r2(taxTotal - cgst) : 0;
  const igst = taxType === "inter" ? taxTotal : 0;
  const exact = r2(taxableTotal + taxTotal);
  const grandTotal = Math.round(exact);
  return { subtotal, discountTotal, taxableTotal, taxTotal, cgst, sgst, igst, roundOff: r2(grandTotal - exact), grandTotal };
}
