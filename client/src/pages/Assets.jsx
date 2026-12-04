import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Printer } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../context/Auth';
import { PageHead } from '../components/Shells';
import { Spinner, ErrorBox, Empty, AssetStatus } from '../components/ui';
import AssetForm from '../components/AssetForm';
import { ASSET_STATUS, fmtDate } from '../lib/meta';

export default function Assets() {
  const { isAdmin } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState({ q: '', status: '', category: '', location: '' });
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(false);
  const [sel, setSel] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setErr('');
      api.get('/assets', { params: Object.fromEntries(Object.entries(q).filter(([, v]) => v)) }).then((r) => setData(r.data)).catch((e) => setErr(errMsg(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const set = (k) => (e) => setQ({ ...q, [k]: e.target.value });
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <PageHead title="Assets" sub="Every registered asset and its current state.">
        {sel.length > 0 && <button className="btn btn-ghost" onClick={() => nav(`/app/labels?ids=${sel.join(',')}`)}><Printer size={16} /> Print {sel.length} labels</button>}
        {isAdmin && <button className="btn btn-primary" onClick={() => setForm(true)}><Plus size={16} /> Register asset</button>}
      </PageHead>

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative"><Search size={16} className="absolute left-3 top-3 text-muted" /><input className="input !pl-9" placeholder="Search name, code, location" aria-label="Search assets" value={q.q} onChange={set('q')} /></div>
        <select className="input" aria-label="Filter by status" value={q.status} onChange={set('status')}><option value="">All statuses</option>{Object.entries(ASSET_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select className="input" aria-label="Filter by category" value={q.category} onChange={set('category')}><option value="">All categories</option>{data?.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <input className="input" placeholder="Filter by location" aria-label="Filter by location" value={q.location} onChange={set('location')} />
      </div>

      {err ? <ErrorBox message={err} /> : !data ? <Spinner /> : data.assets.length === 0 ? (
        <Empty title="No assets match" action={isAdmin && <button className="btn btn-primary" onClick={() => setForm(true)}>Register an asset</button>}>Change the filters, or register a new asset to generate its QR code.</Empty>
      ) : (
        <ul className="card divide-y divide-line">
          {data.assets.map((a) => (
            <li key={a._id} className="flex items-center gap-3 p-3 sm:p-4">
              <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={sel.includes(a._id)} onChange={() => toggle(a._id)} aria-label={`Select ${a.name} for label sheet`} />
              <Link to={`/app/assets/${a._id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="truncate font-semibold">{a.name}</p><p className="text-xs text-muted"><span className="font-mono">{a.assetCode}</span> · {a.category} · {a.location}</p></div>
                <div className="flex items-center gap-3 text-xs text-muted"><span className="hidden sm:inline">Next service {fmtDate(a.nextServiceDate)}</span><AssetStatus status={a.status} /></div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {form && <AssetForm categories={data?.categories} onClose={() => setForm(false)} onSaved={(a) => nav(`/app/assets/${a._id}`)} />}
    </>
  );
}
