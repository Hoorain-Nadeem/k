import rateLimit from 'express-rate-limit';

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { message } });

export const authLimiter = make(15 * 60 * 1000, 30, 'Too many attempts. Try again in a few minutes.');
export const publicReportLimiter = make(60 * 60 * 1000, 20, 'Too many reports from this network. Try again later.');
export const aiLimiter = make(10 * 60 * 1000, 20, 'AI triage limit reached. You can still fill the form manually.');
