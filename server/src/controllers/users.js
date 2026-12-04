import { z } from 'zod';
import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';

export const listUsers = asyncHandler(async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  res.json({ users: await User.find(filter).select('name email role createdAt').sort('name') });
});

export const setRole = asyncHandler(async (req, res) => {
  const { role } = z.object({ role: z.enum(['admin', 'technician']) }).parse(req.body);
  if (String(req.user._id) === req.params.id) throw new HttpError(400, 'You cannot change your own role');
  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('name email role');
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user });
});
