import { z } from 'zod';
import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';
import { cookieOptions, signToken } from '../middleware/auth.js';

const registerSchema = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(6) });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

export const register = asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body);
  if (await User.findOne({ email: body.email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  // The first account becomes the administrator; everyone else signs up as a technician.
  const role = (await User.countDocuments()) === 0 ? 'admin' : 'technician';
  const user = await User.create({ ...body, role });
  res.cookie('token', signToken(user), cookieOptions()).status(201).json({ user: publicUser(user) });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.matches(password))) throw new HttpError(401, 'Incorrect email or password');
  res.cookie('token', signToken(user), cookieOptions()).json({ user: publicUser(user) });
});

export const logout = (_req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie('token', opts).json({ message: 'Logged out' });
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });
