import { CircleCheck, CircleAlert, Search, Wrench, PackageSearch, Ban, ShieldAlert, Archive, RotateCcw, UserCheck, FileWarning, Lock } from 'lucide-react';

export const ISSUE_STATUS = {
  reported: { label: 'Reported', tone: 'tone-danger', icon: FileWarning },
  assigned: { label: 'Assigned', tone: 'tone-info', icon: UserCheck },
  inspection_started: { label: 'Inspection started', tone: 'tone-warn', icon: Search },
  maintenance_in_progress: { label: 'Maintenance in progress', tone: 'tone-warn', icon: Wrench },
  waiting_for_parts: { label: 'Waiting for parts', tone: 'tone-muted', icon: PackageSearch },
  resolved: { label: 'Resolved', tone: 'tone-ok', icon: CircleCheck },
  closed: { label: 'Closed', tone: 'tone-muted', icon: Lock },
  reopened: { label: 'Reopened', tone: 'tone-danger', icon: RotateCcw },
};

export const ASSET_STATUS = {
  operational: { label: 'Operational', tone: 'tone-ok', icon: CircleCheck },
  issue_reported: { label: 'Issue reported', tone: 'tone-danger', icon: CircleAlert },
  under_inspection: { label: 'Under inspection', tone: 'tone-warn', icon: Search },
  under_maintenance: { label: 'Under maintenance', tone: 'tone-warn', icon: Wrench },
  out_of_service: { label: 'Out of service', tone: 'tone-danger', icon: Ban },
  retired: { label: 'Retired', tone: 'tone-muted', icon: Archive },
};

export const PRIORITY = {
  low: { label: 'Low', tone: 'tone-muted' },
  medium: { label: 'Medium', tone: 'tone-info' },
  high: { label: 'High', tone: 'tone-warn' },
  critical: { label: 'Critical', tone: 'tone-danger', icon: ShieldAlert },
};

// Mirrors server/src/utils/workflow.js (the server is still the authority).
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

export const ACTION_LABEL = {
  inspection_started: 'Start inspection',
  maintenance_in_progress: 'Begin repair work',
  waiting_for_parts: 'Mark waiting for parts',
  resolved: 'Mark resolved',
  closed: 'Close issue',
  reopened: 'Reopen issue',
};

export const CONDITIONS = ['excellent', 'good', 'fair', 'poor'];
export const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set');
export const fmtDateTime = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const money = (n) => `Rs ${Number(n || 0).toLocaleString()}`;
