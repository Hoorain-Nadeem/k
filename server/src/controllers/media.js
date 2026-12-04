import Media from '../models/Media.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';

// Serves evidence files stored in MongoDB.
export const getMedia = asyncHandler(async (req, res) => {
  const media = await Media.findOne({ publicId: req.params.publicId });
  if (!media) throw new HttpError(404, 'File not found');
  res.set({
    'Content-Type': media.mimeType,
    'Content-Length': media.size,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(media.data);
});
