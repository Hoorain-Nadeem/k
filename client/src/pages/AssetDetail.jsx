import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Download, Copy, ExternalLink, Printer, Pencil, Archive, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../context/Auth';
import { Spinner, ErrorBox, AssetStatus, IssueStatus, Priority, Empty } from '../components/ui';
import AssetForm from '../components/AssetForm';
import { cap, fmtDate, fmtDateTime } from '../lib/meta';

const Fact = ({ k, v }) => (<div><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v || '—'}</dd></div>);

export default function AssetDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [qr, setQr] = useState(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(false);

  const load = () => {
    setErr('');
    api.get(`/assets/${id}`).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e)));
    api.get(`/assets/${id}/qr`).then((r) => setQr(r.data)).catch(() => {});
  };
  useEffect(load, [id]);

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!d) return <Spinner />;
  const { asset, issues, history } = d;

  const copy = async () => { await navigator.clipboard.writeText(qr.url); toast.success('Public link copied'); };
  const download = () => { const a = document.createElement('a'); a.href = qr.qr; a.download = `${asset.assetCode}-qr.png`; a.click(); };
  const retire = async () => {
    const r = await Swal.fire({ title: 'Retire this asset?', text: 'It stays readable and keeps its history, but can no longer receive issues.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Retire asset', confirmButtonColor: '#c4342a' });
    if (!r.isConfirmed) return;
    try { await api.delete(`/assets/${id}`); toast.success('Asset retired'); load(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-muted">{asset.assetCode}</p>
          <h1 className="text-3xl font-extrabold">{asset.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2"><AssetStatus status={asset.status} /><span className="chip tone-info">{asset.category}</span><span className="chip tone-muted">{cap(asset.condition)} condition</span></div>
        </div>
        {isAdmin && asset.status !== 'retired' && <div className="flex gap-2"><button className="btn btn-ghost" onClick={() => setEdit(true)}><Pencil size={16} /> Edit</button><button className="btn btn-danger" onClick={retire}><Archive size={16} /> Retire</button></div>}
      </div>
      {asset.status === 'retired' && <p className="card mb-4 flex items-center gap-2 p-3 text-sm"><Lock size={16} /> This asset is retired. Its record and history are read-only.</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <section className="card p-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Fact k="Location" v={asset.location} /><Fact k="Model" v={asset.model} /><Fact k="Serial number (private)" v={asset.serialNumber} />
              <Fact k="Last service" v={fmtDate(asset.lastServiceDate)} /><Fact k="Next service" v={fmtDate(asset.nextServiceDate)} /><Fact k="Technician" v={asset.assignedTechnician?.name} />
            </dl>
            {asset.notes && <p className="mt-4 rounded-lg bg-paper p-3 text-sm"><span className="font-semibold">Private notes: </span>{asset.notes}</p>}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold">Issues</h2>
            {issues.length === 0 ? <Empty title="No issues reported">When someone scans the QR code and reports a problem, it shows up here.</Empty> : (
              <ul className="card divide-y divide-line">{issues.map((i) => (
                <li key={i._id}><Link to={`/app/issues/${i._id}`} className={`flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-paper ${i.isCritical ? 'critical-edge' : ''}`}>
                  <div><p className="font-semibold">{i.title}</p><p className="text-xs text-muted">{i.issueNumber} · {fmtDate(i.createdAt)}</p></div>
                  <div className="flex gap-2"><Priority priority={i.priority} /><IssueStatus status={i.status} /></div>
                </Link></li>
              ))}</ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold">History</h2>
            <ol className="card relative space-y-0 p-5">
              {history.map((h, idx) => (
                <li key={h._id} className="relative flex gap-4 pb-5 last:pb-0">
                  {idx < history.length - 1 && <span className="absolute left-[5px] top-3 h-full w-px bg-line" />}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-brand" />
                  <div><p className="font-medium">{h.action}{!h.isPublic && <span className="ml-2 chip tone-muted">Internal</span>}</p>{h.detail && <p className="text-sm text-muted">{h.detail}</p>}<p className="text-xs text-muted">{fmtDateTime(h.createdAt)} · {h.actorName}{h.issueNumber && ` · ${h.issueNumber}`}</p></div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="card h-fit p-5">
          <h2 className="text-lg font-bold">QR code</h2>
          <p className="mb-3 text-xs text-muted">Contains only the public link. Renaming or moving the asset never breaks it.</p>
          {qr ? <img src={qr.qr} alt={`QR code linking to the public page of ${asset.name}`} className="w-full rounded-lg border border-line bg-white p-2" /> : <Spinner />}
          {qr && <div className="mt-4 grid gap-2">
            <button className="btn btn-primary" onClick={download}><Download size={16} /> Download QR</button>
            <button className="btn btn-ghost" onClick={copy}><Copy size={16} /> Copy public link</button>
            <a className="btn btn-ghost" href={qr.url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open public page</a>
            <button className="btn btn-ghost" onClick={() => nav(`/app/labels?ids=${asset._id}`)}><Printer size={16} /> Print label</button>
          </div>}
          {qr && <p className="mt-3 break-all font-mono text-[11px] text-muted">{qr.url}</p>}
        </aside>
      </div>
      {edit && <AssetForm asset={asset} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
    </>
  );
}
