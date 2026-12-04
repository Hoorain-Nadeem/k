import History from '../models/History.js';

export function logHistory({ asset, issue, actor, action, detail, isPublic = false }) {
  return History.create({
    asset: asset._id || asset,
    issue: issue?._id,
    issueNumber: issue?.issueNumber,
    actorName: actor?.name || 'Public reporter',
    actorRole: actor?.role || 'reporter',
    action,
    detail,
    isPublic,
  });
}
