import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Session expired, please sign in again');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new HttpError(401, 'Account is disabled or no longer exists');
  req.user = user;
  next();
}

/** Allow only the listed roles. Admin always passes. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (req.user.role === 'admin' || roles.includes(req.user.role)) return next();
  throw new HttpError(403, 'You do not have permission to perform this action');
};
