import { customAlphabet } from 'nanoid';
export const newPublicId = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 12);

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
