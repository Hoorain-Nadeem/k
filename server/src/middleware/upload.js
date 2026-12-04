import multer from 'multer';
import { HttpError } from '../utils/helpers.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) =>
    /^(image|video)\//.test(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only image or video evidence is allowed')),
});
