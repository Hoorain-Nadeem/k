import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles, ShieldAlert, Plus, Trash2, Loader2, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../context/Auth';
import { Spinner, ErrorBox, IssueStatus, Priority, AssetStatus, Field } from '../components/ui';
import { ISSUE_STATUS, TRANSITIONS, ACTION_LABEL, CONDITIONS, cap, fmtDate, fmtDateTime, money } from '../lib/meta';

const STEPS = ['reported', 'assigned', 'inspection_started', 'maintenance_in_progress', 'resolved', 'closed'];
const WORKING = ['inspection_started', 'maintenance_in_progress', 'waiting_for_parts'];

function AiBadge({ f }) { return f?.aiSuggested ? <span className="chip tone-info ml-2">{f.edited ? 'AI-suggested, edited' : 'AI-suggested'}</span> : null; }

function MaintenanceForm({ issue, onDone }) {
  const blank = { inspectionFindings: '', workPerformed: '', laborCost: 0, timeSpentMinutes: 0, completedAt: new Date().toISOString().slice(0, 10), nextServiceDate: '', finalCondition: '' };
  const [f, setF] = useState(blank);
  const [parts, setParts] = useState([]);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setPart = (i, k, v) => setParts(parts.map((p, x) => (x === i ? { ...p, [k]: v } : p)));
  const total = parts.reduce((s, p) => s + (+p.cost || 0) * (+p.quantity || 1), 0) + (+f.laborCost || 0);

  const submit = async (e) => {
    e.preventDefault();
    if ([f.laborCost, ...parts.map((p) => p.cost)].some((n) => +n < 0)) return toast.error('Cost cannot be negative');
    if (f.nextServiceDate && f.nextServiceDate < f.completedAt) return toast.error('Next service date cannot be before the completion date');
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => v !== '' && body.append(k, v));
    body.append('parts', JSON.stringify(parts.filter((p) => p.name)));
    files.forEach((x) => body.append('evidence', x));
    setBusy(true);
    try { await api.post(`/issues/${issue._id}/maintenance`, body); toast.success('Maintenance recorded'); setF(blank); setParts([]); setFiles([]); onDone(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h3 className="text-lg font-bold">Record maintenance</h3>
      <Field label="Inspection findings"><textarea className="input" rows={2} value={f.inspectionFindings} onChange={set('inspectionFindings')} placeholder="What did you find?" /></Field>
      <Field label="Work performed" hint="Required before the issue can be resolved."><textarea className="input" rows={2} required minLength={3} value={f.workPerformed} onChange={set('workPerformed')} placeholder="What did you do?" /></Field>
      <div>
        <span className="label">Parts replaced</span>
        {parts.map((p, i) => (
          <div key={i} className="mb-2 grid grid-cols-[1fr_70px_100px_auto] gap-2">
            <input className="input" placeholder="Part name" aria-label="Part name" value={p.name} onChange={(e) => setPart(i, 'name', e.target.value)} />
            <input className="input" type="number" min="1" aria-label="Quantity" value={p.quantity} onChange={(e) => setPart(i, 'quantity', e.target.value)} />
            <input className="input" type="number" min="0" aria-label="Unit cost" placeholder="Cost" value={p.cost} onChange={(e) => setPart(i, 'cost', e.target.value)} />
            <button type="button" className="btn btn-ghost !px-2.5" aria-label="Remove part" onClick={() => setParts(parts.filter((_, x) => x !== i))}><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={() => setParts([...parts, { name: '', quantity: 1, cost: 0 }])}><Plus size={15} /> Add part</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Labour cost (Rs)"><input className="input" type="number" min="0" value={f.laborCost} onChange={set('laborCost')} /></Field>
        <Field label="Time spent (minutes)"><input className="input" type="number" min="0" value={f.timeSpentMinutes} onChange={set('timeSpentMinutes')} /></Field>
        <Field label="Final condition"><select className="input" value={f.finalCondition} onChange={set('finalCondition')}><option value="">Unchanged</option>{CONDITIONS.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</select></Field>
        <Field label="Completion date"><input className="input" type="date" value={f.completedAt} onChange={set('completedAt')} /></Field>
        <Field label="Next service due"><input className="input" type="date" min={f.completedAt} value={f.nextServiceDate} onChange={set('nextServiceDate')} /></Field>
        <Field label="Evidence photos or video"><input className="input" type="file" accept="image/*,video/*" multiple onChange={(e) => setFiles([...e.target.files].slice(0, 4))} /></Field>
      </div>
      <div className="flex items-center justify-between"><p className="text-sm text-muted">Total cost: <span className="font-semibold text-ink">{money(total)}</span></p><button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Save record</button></div>
    </form>
  );
}

export default function IssueDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [issue, setIssue] = useState(null);
  const [techs, setTechs] = useState([]);
  const [tech, setTech] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [report, setReport] = useState(null);

  const load = () => { setErr(''); api.get(`/issues/${id}`).then((r) => { setIssue(r.data.issue); if (r.data.issue.ai?.summary) setReport({ summary: r.data.issue.ai.summary, preventive: r.data.issue.ai.preventive }); }).catch((e) => setErr(errMsg(e))); };
  useEffect(load, [id]);
  useEffect(() => { if (isAdmin) api.get('/users', { params: { role: 'technician' } }).then((r) => setTechs(r.data.users)).catch(() => {}); }, [isAdmin]);

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!issue) return <Spinner />;

  const run = async (key, fn, ok) => { setBusy(key); try { const r = await fn(); if (ok) toast.success(ok); load(); return r; } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); } };
  const next = (TRANSITIONS[issue.status] || []).filter((t) => t !== 'assigned' && (isAdmin || !['closed', 'reopened'].includes(t)));
  const canAssign = isAdmin && ['reported', 'assigned', 'reopened'].includes(issue.status);
  const working = WORKING.includes(issue.status);
  const stepIdx = STEPS.indexOf(issue.status === 'reopened' ? 'reported' : issue.status === 'waiting_for_parts' ? 'maintenance_in_progress' : issue.status);

  const critical = async () => {
    const { value, isConfirmed } = await Swal.fire({ title: 'Take asset out of service?', input: 'textarea', inputLabel: 'Describe the safety concern', inputValidator: (v) => (!v || v.length < 3 ? 'Add a short reason' : undefined), showCancelButton: true, confirmButtonText: 'Mark critical', confirmButtonColor: '#c4342a' });
    if (isConfirmed) run('crit', () => api.post(`/issues/${id}/critical`, { reason: value }), 'Asset marked out of service');
  };
  const doTransition = (to) => run(to, () => api.post(`/issues/${id}/transition`, { to }), `${ISSUE_STATUS[to].label}`);

  return (
    <>
      <Link to="/app/issues" className="text-sm text-muted hover:text-ink">← All issues</Link>
      <div className={`card mt-3 p-5 ${issue.isCritical ? 'critical-edge' : ''}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-mono text-sm text-muted">{issue.issueNumber}</p><h1 className="text-3xl font-extrabold">{issue.title}<AiBadge f={issue.ai?.title} /></h1>
            <p className="mt-1 text-sm text-muted">On <Link className="font-semibold text-brand" to={`/app/assets/${issue.asset._id}`}>{issue.asset.name}</Link> · {issue.asset.location}</p></div>
          <div className="flex flex-wrap gap-2"><Priority priority={issue.priority} /><IssueStatus status={issue.status} /><AssetStatus status={issue.asset.status} /></div>
        </div>
        <p className="mt-4 whitespace-pre-wrap">{issue.description}</p>
        <p className="mt-3 text-xs text-muted">Reported {fmtDateTime(issue.createdAt)} by {issue.reporter?.name}{issue.reporter?.email && ` (${issue.reporter.email})`}{issue.reporter?.phone && ` · ${issue.reporter.phone}`} · Category: {issue.category}<AiBadge f={issue.ai?.category} /> · Assigned to: {issue.assignedTo?.name || 'nobody yet'}</p>
        {issue.evidence?.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{issue.evidence.map((e) => e.type === 'video' ? <video key={e.url} src={e.url} controls className="h-28 rounded-lg" /> : <a key={e.url} href={e.url} target="_blank" rel="noreferrer"><img src={e.url} alt="Reporter evidence" className="h-28 rounded-lg object-cover" /></a>)}</div>}
      </div>

      <ol className="my-6 flex flex-wrap gap-2 text-xs" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className={`chip ${i <= stepIdx ? 'tone-ok' : 'tone-muted'}`}>{ISSUE_STATUS[s].label}</li>)}
        {issue.status === 'waiting_for_parts' && <li className="chip tone-warn">Waiting for parts</li>}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {issue.ai?.used && (
            <section className="card p-5">
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><Sparkles size={18} className="text-brand" /> AI triage notes <AiBadge f={issue.ai.priority} /></h2>
              {issue.ai.recurringWarning && <p className="mb-3 chip tone-warn">{issue.ai.recurringWarning}</p>}
              <div className="grid gap-4 sm:grid-cols-2"><div><p className="text-sm font-semibold">Possible causes</p><ul className="mt-1 list-disc pl-5 text-sm text-muted">{issue.ai.possibleCauses.map((c) => <li key={c}>{c}</li>)}</ul></div><div><p className="text-sm font-semibold">Suggested initial checks</p><ul className="mt-1 list-disc pl-5 text-sm text-muted">{issue.ai.initialChecks.map((c) => <li key={c}>{c}</li>)}</ul></div></div>
              <p className="mt-3 text-xs text-muted">Advisory only. Confirm on site before acting.</p>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xl font-bold">Maintenance records</h2>
            {issue.maintenance.length === 0 ? <p className="card p-4 text-sm text-muted">No maintenance recorded yet. A note is required before this issue can be resolved.</p> : issue.maintenance.map((m) => (
              <div key={m._id} className="card mb-3 p-4 text-sm">
                <p className="text-xs text-muted">{fmtDateTime(m.completedAt)} · {m.byName}</p>
                {m.inspectionFindings && <p className="mt-2"><span className="font-semibold">Findings: </span>{m.inspectionFindings}</p>}
                <p className="mt-1"><span className="font-semibold">Work: </span>{m.workPerformed}</p>
                {m.parts.length > 0 && <p className="mt-1"><span className="font-semibold">Parts: </span>{m.parts.map((p) => `${p.name} ×${p.quantity}`).join(', ')}</p>}
                <p className="mt-1 text-muted">Cost {money(m.totalCost)} · {m.timeSpentMinutes} min{m.nextServiceDate && ` · Next service ${fmtDate(m.nextServiceDate)}`}</p>
                {m.evidence?.length > 0 && <div className="mt-2 flex gap-2">{m.evidence.map((e) => <a key={e.url} href={e.url} target="_blank" rel="noreferrer"><img src={e.url} alt="Maintenance evidence" className="h-16 rounded object-cover" /></a>)}</div>}
              </div>
            ))}
          </section>
          {working && <MaintenanceForm issue={issue} onDone={load} />}

          {issue.maintenance.length > 0 && (
            <section className="card p-5">
              <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles size={18} className="text-brand" /> Service report</h2>
                <button className="btn btn-ghost" disabled={busy === 'ai'} onClick={async () => { const r = await run('ai', () => api.post(`/issues/${id}/ai-summary`)); if (r) setReport(r.data); }}>{busy === 'ai' && <Loader2 className="animate-spin" size={16} />}{report ? 'Regenerate' : 'Generate with AI'}</button></div>
              {report ? <div className="mt-3 space-y-2 text-sm"><p>{report.summary}</p><p><span className="font-semibold">Preventive recommendation: </span>{report.preventive}</p><p className="text-xs text-muted">AI-generated draft. Review before sharing.</p></div> : <p className="mt-2 text-sm text-muted">Turn rough notes into a professional summary and a preventive recommendation.</p>}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="card space-y-3 p-5">
            <h2 className="text-lg font-bold">Actions</h2>
            {canAssign && (
              <div className="space-y-2"><label className="label" htmlFor="tech">{issue.status === 'assigned' ? 'Reassign technician' : 'Assign technician'}</label>
                <select id="tech" className="input" value={tech} onChange={(e) => setTech(e.target.value)}><option value="">Choose technician</option>{techs.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>
                <button className="btn btn-primary w-full" disabled={!tech || busy === 'assign'} onClick={() => run('assign', () => api.post(`/issues/${id}/assign`, { technicianId: tech }), 'Technician assigned')}><UserCheck size={16} /> Assign</button></div>
            )}
            {next.map((t) => <button key={t} className={`btn w-full ${t === 'resolved' ? 'btn-primary' : 'btn-ghost'}`} disabled={busy === t} onClick={() => doTransition(t)}>{ACTION_LABEL[t]}</button>)}
            {working && !issue.isCritical && <button className="btn btn-danger w-full" onClick={critical}><ShieldAlert size={16} /> Critical safety issue</button>}
            {!canAssign && next.length === 0 && !working && <p className="text-sm text-muted">{issue.status === 'closed' ? 'Closed issues cannot be edited until an administrator reopens them.' : 'No actions available right now.'}</p>}
            {issue.status === 'inspection_started' && issue.maintenance.length === 0 && <p className="text-xs text-muted">Tip: record your findings below, then begin repair work.</p>}
          </section>
        </aside>
      </div>
    </>
  );
}
