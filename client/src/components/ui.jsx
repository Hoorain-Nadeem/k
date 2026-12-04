import { ISSUE_STATUS, ASSET_STATUS, PRIORITY } from '../lib/meta';
import { Loader2, Inbox } from 'lucide-react';

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-extrabold ${className}`}>
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="rgb(var(--ink))" />
        <path d="M7 7h7v7H7zM18 7h7v7h-7zM7 18h7v7H7zM18 18h3v3h-3zM22 22h3v3h-3z" fill="rgb(var(--brand))" />
      </svg>
      MaintainIQ
    </span>
  );
}

const Chip = ({ meta, children }) => {
  const Icon = meta.icon;
  return <span className={`chip ${meta.tone}`}>{Icon && <Icon size={13} aria-hidden />}{children || meta.label}</span>;
};
export const IssueStatus = ({ status }) => <Chip meta={ISSUE_STATUS[status] || ISSUE_STATUS.reported} />;
export const AssetStatus = ({ status }) => <Chip meta={ASSET_STATUS[status] || ASSET_STATUS.operational} />;
export const Priority = ({ priority }) => <Chip meta={PRIORITY[priority] || PRIORITY.medium} />;

export const Spinner = ({ label = 'Loading' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
    <Loader2 className="animate-spin" size={18} /> {label}
  </div>
);

export const Empty = ({ title, children, action }) => (
  <div className="card flex flex-col items-center px-6 py-12 text-center">
    <Inbox className="mb-3 text-muted" size={28} />
    <p className="font-display text-lg font-bold">{title}</p>
    {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="label">{label}</span>
    {children}
    {hint && <span className="hint block">{hint}</span>}
  </label>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div role="alert" className="card border-alert/40 p-4 text-sm">
    <p className="font-semibold text-alert">{message}</p>
    {onRetry && <button className="btn btn-ghost mt-3" onClick={onRetry}>Try again</button>}
  </div>
);
