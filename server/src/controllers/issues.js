import { z } from 'zod';
import Issue from '../models/Issue.js';
import Asset from '../models/Asset.js';
import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';
import { ASSET_STATUS_FOR_ISSUE, canTransition } from '../utils/workflow.js';
import { logHistory } from '../services/history.js';
import { saveEvidence } from '../services/storage.js';
import { summarizeIssue } from '../services/ai.js';

const label = (s) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const POPULATE = [{ path: 'asset', select: 'name assetCode location status publicId category' }, { path: 'assignedTo', select: 'name email' }];

async function loadIssue(req) {
  const issue = await Issue.findById(req.params.id).populate(POPULATE);
  if (!issue) throw new HttpError(404, 'Issue not found');
  const isAdmin = req.user.role === 'admin';
  const isOwner = issue.assignedTo && String(issue.assignedTo._id) === String(req.user._id);
  if (!isAdmin && !isOwner) throw new HttpError(403, 'This issue is not assigned to you');
  return issue;
}

async function setAssetStatus(assetId, status, extra = {}) {
  return Asset.findByIdAndUpdate(assetId, { status, ...extra }, { new: true });
}

export const listIssues = asyncHandler(async (req, res) => {
  const { q, status, priority, technician, asset, open } = req.query;
  const filter = {};
  if (req.user.role === 'technician') filter.assignedTo = req.user._id; // server-side scoping
  else if (technician) filter.assignedTo = technician === 'unassigned' ? null : technician;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (asset) filter.asset = asset;
  if (open === 'true') filter.status = { $nin: ['resolved', 'closed'] };
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: rx }, { issueNumber: rx }, { description: rx }];
  }
  const issues = await Issue.find(filter).populate(POPULATE).sort('-createdAt').limit(300);
  res.json({ issues });
});

export const getIssue = asyncHandler(async (req, res) => {
  const issue = await loadIssue(req);
  res.json({ issue });
});

export const assignIssue = asyncHandler(async (req, res) => {
  const { technicianId } = z.object({ technicianId: z.string().min(1) }).parse(req.body);
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new HttpError(404, 'Issue not found');
  const tech = await User.findById(technicianId);
  if (!tech || tech.role !== 'technician') throw new HttpError(400, 'Choose a valid technician');
  const reassign = issue.status === 'assigned';
  if (!reassign && !canTransition(issue.status, 'assigned')) throw new HttpError(400, `Cannot assign an issue that is ${label(issue.status)}`);
  issue.assignedTo = tech._id;
  issue.status = 'assigned';
  await issue.save();
  const asset = await setAssetStatus(issue.asset, 'issue_reported', { assignedTechnician: tech._id });
  await logHistory({ asset, issue, actor: req.user, action: reassign ? 'Issue reassigned' : 'Issue assigned', detail: `Assigned to ${tech.name}` });
  res.json({ issue: await issue.populate(POPULATE) });
});

export const transitionIssue = asyncHandler(async (req, res) => {
  const { to } = z.object({ to: z.string() }).parse(req.body);
  const issue = await loadIssue(req);
  const isAdmin = req.user.role === 'admin';
  if (to === 'assigned') throw new HttpError(400, 'Use the assign action to assign a technician');
  if (['closed', 'reopened'].includes(to) && !isAdmin) throw new HttpError(403, 'Only an administrator can close or reopen issues');
  if (!canTransition(issue.status, to)) throw new HttpError(400, `Invalid change: ${label(issue.status)} → ${label(to)}`);
  if (to === 'resolved' && issue.maintenance.length === 0) throw new HttpError(400, 'Add a maintenance note before resolving this issue');

  const assetDoc = await Asset.findById(issue.asset._id);
  if (assetDoc.status === 'retired') throw new HttpError(400, 'This asset is retired');

  issue.status = to;
  if (to === 'resolved') issue.resolvedAt = new Date();
  if (to === 'reopened') { issue.resolvedAt = undefined; issue.isCritical = issue.priority === 'critical'; }
  await issue.save();

  const extra = {};
  if (to === 'resolved') {
    const last = issue.maintenance[issue.maintenance.length - 1];
    extra.lastServiceDate = last.completedAt || new Date();
    extra.nextServiceDate = last.nextServiceDate || assetDoc.nextServiceDate;
    if (last.finalCondition) extra.condition = last.finalCondition;
  }
  const asset = await setAssetStatus(assetDoc._id, ASSET_STATUS_FOR_ISSUE[to], extra);
  await logHistory({
    asset, issue, actor: req.user, action: `Issue ${label(to).toLowerCase()}`,
    detail: `${issue.issueNumber}: ${issue.title}`,
    isPublic: ['resolved', 'reopened', 'inspection_started'].includes(to),
  });
  res.json({ issue, asset });
});

const maintenanceSchema = z.object({
  inspectionFindings: z.string().optional(),
  workPerformed: z.string().min(3, 'Describe the work performed'),
  parts: z.preprocess((v) => (typeof v === 'string' ? JSON.parse(v || '[]') : v ?? []), z.array(z.object({
    name: z.string().min(1), quantity: z.coerce.number().int().min(1).default(1), cost: z.coerce.number().min(0, 'Cost cannot be negative').default(0),
  }))),
  laborCost: z.coerce.number().min(0, 'Cost cannot be negative').default(0),
  timeSpentMinutes: z.coerce.number().min(0).default(0),
  completedAt: z.preprocess((v) => (v ? v : undefined), z.coerce.date().optional()),
  nextServiceDate: z.preprocess((v) => (v ? v : undefined), z.coerce.date().optional()),
  finalCondition: z.preprocess((v) => (v ? v : undefined), z.enum(['excellent', 'good', 'fair', 'poor']).optional()),
});

export const addMaintenance = asyncHandler(async (req, res) => {
  const issue = await loadIssue(req);
  if (!['inspection_started', 'maintenance_in_progress', 'waiting_for_parts'].includes(issue.status))
    throw new HttpError(400, 'Start the inspection before recording maintenance. Closed or resolved issues cannot be edited until reopened.');
  const data = maintenanceSchema.parse(req.body);
  const completedAt = data.completedAt || new Date();
  if (data.nextServiceDate && data.nextServiceDate < completedAt) throw new HttpError(400, 'Next service date cannot be before the maintenance completion date');
  const evidence = await saveEvidence(req.files, req);
  const totalCost = data.parts.reduce((s, p) => s + p.cost * p.quantity, 0) + data.laborCost;
  issue.maintenance.push({ ...data, completedAt, totalCost, evidence, by: req.user._id, byName: req.user.name });
  await issue.save();
  const partsText = data.parts.length ? ` Parts: ${data.parts.map((p) => `${p.name} ×${p.quantity}`).join(', ')}.` : '';
  await logHistory({ asset: issue.asset._id, issue, actor: req.user, action: 'Maintenance recorded', detail: `${data.workPerformed}.${partsText}`.slice(0, 280) });
  res.status(201).json({ issue });
});

export const markCritical = asyncHandler(async (req, res) => {
  const { reason } = z.object({ reason: z.string().min(3, 'Explain the safety concern') }).parse(req.body);
  const issue = await loadIssue(req);
  issue.isCritical = true;
  issue.priority = 'critical';
  await issue.save();
  const asset = await setAssetStatus(issue.asset._id, 'out_of_service');
  await logHistory({ asset, issue, actor: req.user, action: 'Asset taken out of service', detail: reason, isPublic: true });
  res.json({ issue, asset });
});

export const aiSummary = asyncHandler(async (req, res) => {
  const issue = await loadIssue(req);
  if (!issue.maintenance.length) throw new HttpError(400, 'Record maintenance before generating a summary');
  const asset = await Asset.findById(issue.asset._id);
  const result = await summarizeIssue({ asset, issue });
  issue.ai.summary = result.summary;
  issue.ai.preventive = result.preventive;
  await issue.save();
  res.json({ ...result });
});
