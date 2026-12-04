import { newPublicId } from '../utils/helpers.js';
import Media from '../models/Media.js';

function baseUrl(req) {
  return (process.env.PUBLIC_API_URL || '').replace(/\/$/, '') || `${req.protocol}://${req.get('host')}`;
}

// Files arrive in memory (multer.memoryStorage) and are saved to MongoDB.
// Nothing is written to disk.
export async function saveEvidence(files = [], req) {
  const out = [];
  for (const file of files) {
    const type = file.mimetype.startsWith('video') ? 'video' : 'image';
    const publicId = newPublicId();
    await Media.create({ publicId, mimeType: file.mimetype, size: file.size, data: file.buffer });
    out.push({ url: `${baseUrl(req)}/api/media/${publicId}`, type });
  }
  return out;
}
