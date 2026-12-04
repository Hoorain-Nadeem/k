import mongoose from 'mongoose';

// Append-only audit trail. Update/delete operations are blocked at the schema level.
const historySchema = new mongoose.Schema(
  {
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
    issue: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue' },
    issueNumber: String,
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    action: { type: String, required: true },
    detail: String,
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const block = function (next) { next(new Error('History records are immutable')); };
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndDelete', 'deleteOne', 'deleteMany', 'replaceOne']
  .forEach((op) => historySchema.pre(op, block));

export default mongoose.model('History', historySchema);
