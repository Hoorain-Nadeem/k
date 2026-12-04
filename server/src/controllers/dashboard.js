import Asset from '../models/Asset.js';
import Issue from '../models/Issue.js';
import { asyncHandler } from '../utils/helpers.js';

export const summary = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const issueScope = isAdmin ? {} : { assignedTo: req.user._id };
  const open = { ...issueScope, status: { $nin: ['resolved', 'closed'] } };
  const now = new Date();
  const soon = new Date(Date.now() + 14 * 864e5);

  const [openIssues, criticalIssues, unassigned, byStatus, recent, recurring, dueSoon, assetStatus] = await Promise.all([
    Issue.countDocuments(open),
    Issue.countDocuments({ ...open, $or: [{ isCritical: true }, { priority: 'critical' }] }),
    isAdmin ? Issue.countDocuments({ status: 'reported', assignedTo: null }) : 0,
    Issue.aggregate([{ $match: issueScope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Issue.find(open).populate('asset', 'name assetCode').populate('assignedTo', 'name').sort('-createdAt').limit(6),
    isAdmin ? Issue.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 90 * 864e5) } } },
      { $group: { _id: '$asset', count: { $sum: 1 }, last: { $max: '$title' } } },
      { $match: { count: { $gte: 2 } } }, { $sort: { count: -1 } }, { $limit: 5 },
      { $lookup: { from: 'assets', localField: '_id', foreignField: '_id', as: 'asset' } }, { $unwind: '$asset' },
      { $project: { count: 1, last: 1, name: '$asset.name', assetCode: '$asset.assetCode', id: '$asset._id' } },
    ]) : [],
    Asset.find({ status: { $ne: 'retired' }, nextServiceDate: { $lte: soon }, ...(isAdmin ? {} : { assignedTechnician: req.user._id }) }).select('name assetCode nextServiceDate').sort('nextServiceDate').limit(6),
    isAdmin ? Asset.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]) : [],
  ]);

  res.json({
    cards: { openIssues, criticalIssues, unassigned, overdueService: dueSoon.filter((a) => a.nextServiceDate < now).length, dueSoon: dueSoon.length },
    byStatus, assetStatus, recent, recurring, dueSoon,
  });
});
