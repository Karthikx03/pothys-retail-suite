const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Build a case-insensitive "contains" filter across the given fields. */
export function searchFilter(q, fields) {
  if (!q || !String(q).trim()) return {};
  const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
  return { $or: fields.map((f) => ({ [f]: rx })) };
}

export function pageParams(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

/** Run a paginated find and return the standard list envelope. */
export async function paginate(Model, filter, query, { sort = { createdAt: -1 }, populate } = {}) {
  const { page, limit, skip } = pageParams(query);
  let finder = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (populate) finder = finder.populate(populate);
  const [data, total] = await Promise.all([finder, Model.countDocuments(filter)]);
  return { data, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}
