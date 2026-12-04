import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, errMsg } from '../lib/api';
import { PublicShell } from '../components/Shells';
import { Field, IssueStatus, Priority } from '../components/ui';
import { fmtDateTime } from '../lib/meta';

export default function TrackIssue() {
  const { number } = useParams();
  const nav = useNavigate();
  const [q, setQ] = useState(number || '');
  const [issue, setIssue] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setIssue(null); setErr('');
    if (number) api.get(`/public/issues/${number}`).then((r) => setIssue(r.data.issue)).catch((e) => setErr(errMsg(e)));
  }, [number]);

  return (
    <PublicShell>
      <h1 className="text-3xl font-extrabold">Track a report</h1>
      <form className="card mt-5 space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/track/${q.trim().toUpperCase()}`); }}>
        <Field label="Issue number"><input className="input font-mono uppercase" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ISS-00001" required /></Field>
        <button className="btn btn-primary w-full">Check status</button>
      </form>
      {err && <p role="alert" className="card mt-4 border-alert/40 p-4 text-sm text-alert">{err}</p>}
      {issue && (
        <div className="card mt-4 space-y-3 p-5">
          <p className="font-mono text-sm text-muted">{issue.issueNumber}</p>
          <h2 className="text-xl font-bold">{issue.title}</h2>
          <div className="flex gap-2"><IssueStatus status={issue.status} /><Priority priority={issue.priority} /></div>
          <p className="text-sm text-muted">{issue.asset?.name} · Reported {fmtDateTime(issue.createdAt)}{issue.resolvedAt && ` · Resolved ${fmtDateTime(issue.resolvedAt)}`}</p>
        </div>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/" className="text-brand underline">MaintainIQ home</Link></p>
    </PublicShell>
  );
}
