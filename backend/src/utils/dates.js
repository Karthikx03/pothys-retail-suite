// The store operates in India; all day boundaries and report buckets use IST.
export const TZ = 'Asia/Kolkata';
const OFFSET_MS = 330 * 60 * 1000;
const DAY = 86400000;

export const startOfDay = (d = new Date()) => new Date(Math.floor((d.getTime() + OFFSET_MS) / DAY) * DAY - OFFSET_MS);
export const addDays = (d, n) => new Date(d.getTime() + n * DAY);
export const startOfMonth = (d = new Date()) => {
  const ist = new Date(d.getTime() + OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - OFFSET_MS);
};
export const addMonths = (d, n) => {
  const ist = new Date(d.getTime() + OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + n, 1) - OFFSET_MS);
};
/** yyyy-mm-dd key for a date, in IST. */
export const dayKey = (d) => new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);

/** Parse ?from=YYYY-MM-DD&to=YYYY-MM-DD as inclusive IST days. Returns null bounds when absent. */
export function parseRange(query, defaultDays) {
  const valid = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  let from = valid(query.from) ? new Date(`${query.from}T00:00:00+05:30`) : null;
  const to = valid(query.to) ? addDays(new Date(`${query.to}T00:00:00+05:30`), 1) : null; // exclusive
  if (!from && defaultDays) from = addDays(startOfDay(), -(defaultDays - 1));
  return { from, to };
}

export function rangeMatch(field, { from, to }) {
  if (!from && !to) return {};
  const cond = {};
  if (from) cond.$gte = from;
  if (to) cond.$lt = to;
  return { [field]: cond };
}
