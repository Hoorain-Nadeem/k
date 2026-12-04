import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../context/Auth';
import { PageHead } from '../components/Shells';
import { Spinner, ErrorBox, Empty, IssueStatus, Priority } from '../components/ui';
import { ISSUE_STATUS, PRIORITY, fmtDate } from '../lib/meta';

export default function Issues() {
  const { isAdmin } = useAuth();
  const [sp] = useSearchParams();
  const [q, setQ] = useState({ q: '', status: sp.get('status') || '', priority: sp.get('priority') || '', technician: '', open: sp.get('open') || '' });
  const [issues, setIssues] = useState(null);
  const [techs, setTechs] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { if (isAdmin) api.get('/users', { params: { role: 'technician' } }).then((r) => setTechs(r.data.users)).catch(() => {}); }, [isAdmin]);
  useEffect(() => {
    const t = setTimeout(() => {
      setErr('');
      api.get('/issues', { params: Object.fromEntries(Object.entries(q).filter(([, v]) => v)) }).then((r) => setIssues(r.data.issues)).catch((e) => setErr(errMsg(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const set = (k) => (e) => setQ({ ...q, [k]: e.target.value, ...(k === 'status' ? { open: '' } : {}) });

  return (
    <>
      <PageHead title="Issues" sub={isAdmin ? 'All reported problems.' : 'Issues assigned to you.'} />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative"><Search size={16} className="absolute left-3 top-3 text-muted" /><input className="input !pl-9" placeholder="Search title or issue number" aria-label="Search issues" value={q.q} onChange={set('q')} /></div>
        <select className="input" aria-label="Filter by status" value={q.status} onChange={set('status')}><option value="">{q.open ? 'All open statuses' : 'All statuses'}</option>{Object.entries(ISSUE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select className="input" aria-label="Filter by priority" value={q.priority} onChange={set('priority')}><option value="">All priorities</option>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        {isAdmin && <select className="input" aria-label="Filter by technician" value={q.technician} onChange={set('technician')}><option value="">All technicians</option><option value="unassigned">Unassigned</option>{techs.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>}
      </div>
      {err ? <ErrorBox message={err} /> : !issues ? <Spinner /> : issues.length === 0 ? <Empty title="No issues found">Try different filters. New reports from QR scans appear here.</Empty> : (
        <ul className="card divide-y divide-line">{issues.map((i) => (
          <li key={i._id}><Link to={`/app/issues/${i._id}`} className={`flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-paper ${i.isCritical ? 'critical-edge' : ''}`}>
            <div className="min-w-0"><p className="truncate font-semibold">{i.title}</p><p className="text-xs text-muted"><span className="font-mono">{i.issueNumber}</span> · {i.asset?.name} · {i.assignedTo?.name || 'Unassigned'} · {fmtDate(i.createdAt)}</p></div>
            <div className="flex gap-2"><Priority priority={i.priority} /><IssueStatus status={i.status} /></div>
          </Link></li>
        ))}</ul>
      )}
    </>
  );
}
