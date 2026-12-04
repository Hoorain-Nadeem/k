import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev-secret-change-me';

export const cookieOptions = () => {
  const sameSite = process.env.COOKIE_SAMESITE || 'lax';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

export const signToken = (user) => jwt.sign({ id: user._id }, JWT_SECRET(), { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.token;
  if (!token) throw new HttpError(401, 'Please log in to continue');
  let payload;
  try { payload = jwt.verify(token, JWT_SECRET()); }
  catch { throw new HttpError(401, 'Session expired. Please log in again'); }
  const user = await User.findById(payload.id);
  if (!user) throw new HttpError(401, 'Account no longer exists');
  req.user = user;
  next();
});

// Authorization is enforced here, on the server, regardless of what the UI shows.
export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'You do not have permission to do this'));
