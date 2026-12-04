import { z } from 'zod';
import Asset from '../models/Asset.js';
import Issue from '../models/Issue.js';
import History from '../models/History.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';
import { nextIssueNumber } from '../models/Counter.js';
import { logHistory } from '../services/history.js';
import { saveEvidence } from '../services/storage.js';
import { triageComplaint } from '../services/ai.js';

async function findPublicAsset(publicId) {
  const asset = await Asset.findOne({ publicId });
  if (!asset) throw new HttpError(404, 'We could not find an asset for this link. Check the QR code or ask your maintenance team.');
  return asset;
}

// Only safe fields leave this endpoint: no serials, notes, costs, technicians or user details.
export const getPublicAsset = asyncHandler(async (req, res) => {
  const asset = await findPublicAsset(req.params.publicId);
  const recent = await History.find({ asset: asset._id, isPublic: true }).sort('-createdAt').limit(8).select('action createdAt -_id');
  const openIssues = await Issue.countDocuments({ asset: asset._id, status: { $nin: ['resolved', 'closed'] } });
  res.json({
    asset: {
      publicId: asset.publicId, name: asset.name, assetCode: asset.assetCode, category: asset.category, location: asset.location,
      condition: asset.condition, status: asset.status, lastServiceDate: asset.lastServiceDate, nextServiceDate: asset.nextServiceDate,
      retired: asset.status === 'retired', openIssues,
    },
    recentActivity: recent,
  });
});

const reportSchema = z.object({
  title: z.string().min(3, 'Add a short title'),
  description: z.string().min(10, 'Describe the problem in a sentence or two'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  category: z.string().min(2).default('General'),
  reporterName: z.string().min(2, 'Enter your name'),
  reporterEmail: z.preprocess((v) => (v ? v : undefined), z.string().email().optional()),
  reporterPhone: z.string().optional(),
  ai: z.preprocess((v) => (typeof v === 'string' && v ? JSON.parse(v) : undefined), z.object({
    title: z.string(), category: z.string(), priority: z.string(),
    possibleCauses: z.array(z.string()).default([]), initialChecks: z.array(z.string()).default([]), recurringWarning: z.string().optional().default(''),
  }).optional()),
});

export const reportIssue = asyncHandler(async (req, res) => {
  const asset = await findPublicAsset(req.params.publicId);
  if (asset.status === 'retired') throw new HttpError(400, 'This asset is retired and cannot receive new issues');
  const d = reportSchema.parse(req.body);
  const evidence = await saveEvidence(req.files, req);
  const issue = await Issue.create({
    issueNumber: await nextIssueNumber(),
    asset: asset._id,
    title: d.title, description: d.description, category: d.category, priority: d.priority,
    isCritical: d.priority === 'critical',
    reporter: { name: d.reporterName, email: d.reporterEmail, phone: d.reporterPhone },
    evidence,
    ai: d.ai ? {
      used: true,
      // Track what the AI suggested and whether the reporter changed it before saving.
      title: { aiSuggested: true, edited: d.ai.title !== d.title },
      category: { aiSuggested: true, edited: d.ai.category !== d.category },
      priority: { aiSuggested: true, edited: d.ai.priority !== d.priority },
      possibleCauses: d.ai.possibleCauses, initialChecks: d.ai.initialChecks, recurringWarning: d.ai.recurringWarning,
    } : { used: false },
  });
  // Don't downgrade an asset that is already out of service.
  if (asset.status !== 'out_of_service') { asset.status = 'issue_reported'; await asset.save(); }
  await logHistory({ asset, issue, actor: null, action: 'Issue reported', detail: `${issue.issueNumber}: ${issue.title}`, isPublic: true });
  res.status(201).json({ issueNumber: issue.issueNumber, status: issue.status, priority: issue.priority });
});

export const trackIssue = asyncHandler(async (req, res) => {
  const issue = await Issue.findOne({ issueNumber: req.params.issueNumber.toUpperCase() }).populate('asset', 'name assetCode');
  if (!issue) throw new HttpError(404, 'No issue found with that number');
  res.json({ issue: { issueNumber: issue.issueNumber, title: issue.title, status: issue.status, priority: issue.priority, asset: issue.asset, createdAt: issue.createdAt, resolvedAt: issue.resolvedAt } });
});

export const triage = asyncHandler(async (req, res) => {
  const { complaint } = z.object({ complaint: z.string().min(8, 'Describe the problem in a few words').max(1500) }).parse(req.body);
  const asset = await findPublicAsset(req.params.publicId);
  const history = await Issue.find({ asset: asset._id, createdAt: { $gte: new Date(Date.now() - 90 * 864e5) } }).select('title category status createdAt').limit(10);
  res.json(await triageComplaint({ asset, complaint, history }));
});
