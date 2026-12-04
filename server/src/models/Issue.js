import mongoose from 'mongoose';
import { ISSUE_STATUSES } from '../utils/workflow.js';

const evidence = new mongoose.Schema({ url: String, type: { type: String, default: 'image' } }, { _id: false });

const maintenanceSchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    inspectionFindings: { type: String, trim: true },
    workPerformed: { type: String, required: true, trim: true },
    parts: [{ name: String, quantity: { type: Number, default: 1, min: 1 }, cost: { type: Number, default: 0, min: 0 }, _id: false }],
    laborCost: { type: Number, default: 0, min: 0 },
    totalCost: { type: Number, default: 0, min: 0 },
    timeSpentMinutes: { type: Number, default: 0, min: 0 },
    completedAt: { type: Date, default: Date.now },
    nextServiceDate: Date,
    finalCondition: { type: String, enum: ['excellent', 'good', 'fair', 'poor'] },
    evidence: [evidence],
  },
  { timestamps: true }
);

const aiField = new mongoose.Schema({ aiSuggested: Boolean, edited: Boolean }, { _id: false });

const issueSchema = new mongoose.Schema(
  {
    issueNumber: { type: String, required: true, unique: true },
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    status: { type: String, enum: ISSUE_STATUSES, default: 'reported', index: true },
    isCritical: { type: Boolean, default: false },
    reporter: { name: String, email: String, phone: String },
    evidence: [evidence],
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    maintenance: [maintenanceSchema],
    resolvedAt: Date,
    ai: {
      used: { type: Boolean, default: false },
      title: aiField,
      category: aiField,
      priority: aiField,
      possibleCauses: [String],
      initialChecks: [String],
      recurringWarning: String,
      summary: String,
      preventive: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Issue', issueSchema);
