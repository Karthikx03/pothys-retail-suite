/** Round to 2 decimal places, avoiding floating point drift (e.g. 1.005 -> 1.01). */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const inrFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
/** ₹1,23,456.5 style, for human-readable messages. */
export const inr = (n) => inrFormat.format(n);

export const METHOD_NAMES = { cash: 'cash', upi: 'UPI', card: 'card', bank: 'bank transfer' };
