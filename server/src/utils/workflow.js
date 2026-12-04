// Single source of truth for the issue state machine and the asset status each state implies.
export const ISSUE_STATUSES = [
  'reported', 'assigned', 'inspection_started', 'maintenance_in_progress',
  'waiting_for_parts', 'resolved', 'closed', 'reopened',
];
export const ASSET_STATUSES = [
  'operational', 'issue_reported', 'under_inspection', 'under_maintenance', 'out_of_service', 'retired',
];

export const TRANSITIONS = {
  reported: ['assigned'],
  assigned: ['inspection_started'],
  inspection_started: ['maintenance_in_progress', 'waiting_for_parts'],
  maintenance_in_progress: ['waiting_for_parts', 'resolved'],
  waiting_for_parts: ['maintenance_in_progress'],
  resolved: ['closed', 'reopened'],
  closed: ['reopened'],
  reopened: ['assigned', 'inspection_started'],
};

export const ASSET_STATUS_FOR_ISSUE = {
  reported: 'issue_reported',
  assigned: 'issue_reported',
  reopened: 'issue_reported',
  inspection_started: 'under_inspection',
  maintenance_in_progress: 'under_maintenance',
  waiting_for_parts: 'under_maintenance',
  resolved: 'operational',
  closed: 'operational',
};

export const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
export const isOpen = (status) => !['resolved', 'closed'].includes(status);
