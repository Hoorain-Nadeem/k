import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, CalendarCheck, CalendarClock, Megaphone, SearchX, Lock } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { PublicShell } from '../components/Shells';
import { Spinner, AssetStatus, ErrorBox } from '../components/ui';
import { cap, fmtDate, fmtDateTime } from '../lib/meta';

export default function PublicAsset() {
  const { publicId } = useParams();
  const [d, setD] = useState(null);
  const [state, setState] = useState('loading');
  const [msg, setMsg] = useState('');
  const load = () => {
    setState('loading');
    api.get(`/public/assets/${publicId}`).then((r) => { setD(r.data); setState('ok'); })
      .catch((e) => { setMsg(errMsg(e)); setState(e.response?.status === 404 ? 'missing' : 'error'); });
  };
  useEffect(load, [publicId]);

  return (
    <PublicShell>
      {state === 'loading' && <Spinner />}
      {state === 'error' && <ErrorBox message={msg} onRetry={load} />}
      {state === 'missing' && (
        <div className="card flex flex-col items-center p-10 text-center"><SearchX size={36} className="text-muted" /><h1 className="mt-3 text-2xl font-extrabold">Asset not found</h1><p className="mt-2 text-sm text-muted">{msg}</p><Link to="/track" className="btn btn-ghost mt-5">Track an existing report</Link></div>
      )}
      {state === 'ok' && (() => {
        const a = d.asset;
        return (
          <div className="space-y-4">
            <section className="card p-5">
              <p className="font-mono text-sm text-muted">{a.assetCode}</p>
              <h1 className="mt-0.5 text-3xl font-extrabold">{a.name}</h1>
              <div className="mt-3 flex flex-wrap gap-2"><AssetStatus status={a.status} /><span className="chip tone-info">{a.category}</span><span className="chip tone-muted">{cap(a.condition)} condition</span></div>
              {a.retired && <p className="mt-4 flex items-center gap-2 rounded-lg bg-paper p-3 text-sm"><Lock size={16} /> This asset has been retired and can no longer be reported on.</p>}
              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex gap-3"><MapPin size={17} className="mt-0.5 text-muted" /><div><dt className="text-xs text-muted">Location</dt><dd className="font-medium">{a.location}</dd></div></div>
                <div className="flex gap-3"><CalendarCheck size={17} className="mt-0.5 text-muted" /><div><dt className="text-xs text-muted">Last service</dt><dd className="font-medium">{fmtDate(a.lastServiceDate)}</dd></div></div>
                <div className="flex gap-3"><CalendarClock size={17} className="mt-0.5 text-muted" /><div><dt className="text-xs text-muted">Next service</dt><dd className="font-medium">{fmtDate(a.nextServiceDate)}</dd></div></div>
              </dl>
              {a.openIssues > 0 && <p className="mt-4 text-sm text-muted">{a.openIssues} open {a.openIssues === 1 ? 'report is' : 'reports are'} already being handled.</p>}
              {!a.retired && <Link to={`/a/${publicId}/report`} className="btn btn-primary mt-5 w-full !py-3"><Megaphone size={17} /> Report an issue</Link>}
            </section>
            <section>
              <h2 className="mb-2 text-lg font-bold">Recent activity</h2>
              {d.recentActivity.length === 0 ? <p className="card p-4 text-sm text-muted">No activity yet.</p> : <ul className="card divide-y divide-line">{d.recentActivity.map((h, i) => <li key={i} className="flex justify-between gap-3 p-3 text-sm"><span>{h.action}</span><span className="shrink-0 text-xs text-muted">{fmtDateTime(h.createdAt)}</span></li>)}</ul>}
            </section>
            <p className="text-center text-sm"><Link to="/track" className="text-brand underline">Check the status of a report</Link></p>
          </div>
        );
      })()}
    </PublicShell>
  );
}
