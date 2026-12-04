import mongoose from 'mongoose';
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
const Counter = mongoose.model('Counter', counterSchema);

export async function nextIssueNumber() {
  const c = await Counter.findByIdAndUpdate('issue', { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `ISS-${String(c.seq).padStart(5, '0')}`;
}
