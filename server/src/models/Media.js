import mongoose from 'mongoose';

// Evidence files (uploaded via multer memory storage) are stored in MongoDB.
const mediaSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Media', mediaSchema);
