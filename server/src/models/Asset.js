import mongoose from 'mongoose';
import { ASSET_STATUSES } from '../utils/workflow.js';

const assetSchema = new mongoose.Schema(
  {
    assetCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    // Immutable random id used in the QR/public URL. Renaming an asset never changes it.
    publicId: { type: String, required: true, unique: true, immutable: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    model: { type: String, trim: true },
    serialNumber: { type: String, trim: true }, // private
    notes: { type: String, trim: true }, // private
    condition: { type: String, enum: ['excellent', 'good', 'fair', 'poor'], default: 'good' },
    status: { type: String, enum: ASSET_STATUSES, default: 'operational' },
    purchaseDate: Date,
    lastServiceDate: Date,
    nextServiceDate: Date,
    assignedTechnician: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
assetSchema.index({ name: 'text', assetCode: 'text', location: 'text', category: 'text' });

export default mongoose.model('Asset', assetSchema);
