import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ClipboardList, UserX, CalendarClock, Repeat } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../context/Auth';
import { PageHead } from '../components/Shells';
import { Spinner, ErrorBox, IssueStatus, Priority, Empty } from '../components/ui';
import { ASSET_STATUS, fmtDate } from '../lib/meta';

const Stat = ({ icon: Icon, label, value, tone = '', to }) => (
  <Link to={to} className={`card block p-4 transition hover:border-brand ${tone}`}>
    <Icon size={18} className="text-muted" />
    <p className="mt-3 font-display text-4xl font-extrabold">{value}</p>
    <p className="text-sm text-muted">{label}</p>
  </Link>
);

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = () => { setErr(''); api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); };
  useEffect(load, []);

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!d) return <Spinner />;
  const total = d.assetStatus.reduce((s, x) => s + x.count, 0) || 1;

  return (
    <>
      <PageHead title={`Hello, ${user.name.split(' ')[0]}`} sub={isAdmin ? 'Here is what needs attention across all assets.' : 'Your assigned work and upcoming services.'} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={ClipboardList} label={isAdmin ? 'Open issues' : 'My open issues'} value={d.cards.openIssues} to="/app/issues?open=true" />
        <Stat icon={ShieldAlert} label="Critical, still open" value={d.cards.criticalIssues} tone={d.cards.criticalIssues ? 'critical-edge' : ''} to="/app/issues?priority=critical" />
        {isAdmin && <Stat icon={UserX} label="Waiting for a technician" value={d.cards.unassigned} to="/app/issues?status=reported" />}
        <Stat icon={CalendarClock} label={`Service overdue (${d.cards.dueSoon} due in 14 days)`} value={d.cards.overdueService} to="/app/assets" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-xl font-bold">Open work</h2>
          {d.recent.length === 0 ? <Empty title="Nothing open">New reports will appear here as soon as they come in.</Empty> : (
            <ul className="card divide-y divide-line">
              {d.recent.map((i) => (
                <li key={i._id}>
                  <Link to={`/app/issues/${i._id}`} className={`flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-paper ${i.isCritical ? 'critical-edge' : ''}`}>
                    <div className="min-w-0"><p className="truncate font-semibold">{i.title}</p><p className="text-xs text-muted">{i.issueNumber} · {i.asset?.name} · {i.assignedTo?.name || 'Unassigned'}</p></div>
                    <div className="flex gap-2"><Priority priority={i.priority} /><IssueStatus status={i.status} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          {isAdmin && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Asset status</h2>
              <div className="card space-y-3 p-4">
                {d.assetStatus.map((s) => {
                  const m = ASSET_STATUS[s._id]; return (
                    <div key={s._id}>
                      <div className="mb-1 flex justify-between text-sm"><span>{m?.label}</span><span className="font-semibold">{s.count}</span></div>
                      <div className="h-2 rounded bg-paper"><div className={`h-2 rounded ${m?.tone}`} style={{ width: `${(s.count / total) * 100}%`, background: 'currentColor' }} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {isAdmin && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold"><Repeat size={18} /> Failing repeatedly</h2>
              {d.recurring.length === 0 ? <p className="card p-4 text-sm text-muted">No asset has had 2 or more issues in the last 90 days.</p> : (
                <ul className="card divide-y divide-line">{d.recurring.map((r) => (
                  <li key={r.id}><Link to={`/app/assets/${r.id}`} className="flex items-center justify-between p-3 text-sm hover:bg-paper"><span className="font-medium">{r.name}</span><span className="chip tone-warn">{r.count} issues / 90 days</span></Link></li>
                ))}</ul>
              )}
            </section>
          )}
          <section>
            <h2 className="mb-3 text-xl font-bold">Service due soon</h2>
            {d.dueSoon.length === 0 ? <p className="card p-4 text-sm text-muted">No services due in the next 14 days.</p> : (
              <ul className="card divide-y divide-line">{d.dueSoon.map((a) => (
                <li key={a._id}><Link to={`/app/assets/${a._id}`} className="flex items-center justify-between p-3 text-sm hover:bg-paper"><span className="font-medium">{a.name}</span><span className={`chip ${new Date(a.nextServiceDate) < new Date() ? 'tone-danger' : 'tone-info'}`}>{fmtDate(a.nextServiceDate)}</span></Link></li>
              ))}</ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
