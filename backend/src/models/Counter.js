import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically allocate the next document number, e.g. INV-2612-0007.
 * Uses a per-prefix-per-month counter so numbers never collide under concurrency.
 */
export async function nextNumber(prefix, date = new Date()) {
  const yymm = `${String(date.getFullYear()).slice(2)}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const key = `${prefix}-${yymm}`;
  const c = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return `${key}-${String(c.seq).padStart(4, '0')}`;
}

export default Counter;
