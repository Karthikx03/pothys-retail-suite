import { badRequest } from '../utils/errors.js';

/** Validate req.body against a zod schema and replace it with the parsed value. */
export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    const first = details[0];
    throw badRequest(first.path ? `${first.path}: ${first.message}` : first.message, details);
  }
  req.body = result.data;
  next();
};
