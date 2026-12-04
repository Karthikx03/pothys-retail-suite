import Product from '../models/Product.js';
import { conflict } from '../utils/errors.js';

/**
 * Atomically take stock for several lines. Each decrement only succeeds if enough
 * stock remains; if any line fails, the ones already taken are put back.
 */
export async function takeStock(lines) {
  const taken = [];
  for (const { productId, quantity, name } of lines) {
    const updated = await Product.findOneAndUpdate(
      { _id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      await putBackStock(taken);
      const p = await Product.findById(productId).select('stock name');
      throw conflict(`Only ${p?.stock ?? 0} left in stock for "${p?.name ?? name}"`);
    }
    taken.push({ productId, quantity });
  }
}

export async function putBackStock(lines) {
  await Promise.all(
    lines.map(({ productId, quantity }) => Product.updateOne({ _id: productId }, { $inc: { stock: quantity } })),
  );
}
