import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles, Loader2, CircleCheck, ShieldAlert, X, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errMsg } from '../lib/api';
import { PublicShell } from '../components/Shells';
import { Field } from '../components/ui';
import { PRIORITY } from '../lib/meta';

export default function ReportIssue() {
  const { publicId } = useParams();
  const [complaint, setComplaint] = useState('');
  const [f, setF] = useState({ title: '', category: 'General', priority: 'medium', reporterName: '', reporterEmail: '', reporterPhone: '' });
  const [suggestion, setSuggestion] = useState(null); // what the AI proposed (kept to record edits)
  const [aiState, setAiState] = useState('idle'); // idle | loading | error
  const [aiErr, setAiErr] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const suggest = async () => {
    if (complaint.trim().length < 8) return toast.error('Describe the problem in a few words first');
    setAiState('loading'); setAiErr('');
    try {
      const { data } = await api.post(`/public/assets/${publicId}/triage`, { complaint }, { timeout: 20000 });
      setSuggestion(data);
      setF((p) => ({ ...p, title: data.title, category: data.category, priority: data.priority }));
      setAiState('idle');
      if (data.source === 'fallback') toast('AI is unavailable, so we used basic suggestions. Please review them.', { icon: 'ℹ️' });
    } catch (e) { setAiErr(errMsg(e)); setAiState('error'); }
  };
  const reject = () => { setSuggestion(null); toast('AI suggestions removed. Fill in the details yourself.'); };

  const submit = async (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append('description', complaint);
    Object.entries(f).forEach(([k, v]) => v && body.append(k, v));
    if (suggestion) body.append('ai', JSON.stringify({ title: suggestion.title, category: suggestion.category, priority: suggestion.priority, possibleCauses: suggestion.possibleCauses, initialChecks: suggestion.initialChecks, recurringWarning: suggestion.recurringWarning }));
    files.forEach((x) => body.append('evidence', x));
    setBusy(true);
    try { const { data } = await api.post(`/public/assets/${publicId}/issues`, body); setDone(data); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  if (done) return (
    <PublicShell>
      <div className="card flex flex-col items-center p-8 text-center">
        <CircleCheck size={40} className="text-brand" /><h1 className="mt-3 text-2xl font-extrabold">Report received</h1>
        <p className="mt-2 text-sm text-muted">Your issue number is</p><p className="font-mono text-2xl font-bold">{done.issueNumber}</p>
        <p className="mt-2 text-sm text-muted">Keep it to check progress at any time.</p>
        <div className="mt-6 grid w-full gap-2"><Link to={`/track/${done.issueNumber}`} className="btn btn-primary">Track this report</Link><Link to={`/a/${publicId}`} className="btn btn-ghost">Back to the asset</Link></div>
      </div>
    </PublicShell>
  );

  return (
    <PublicShell>
      <Link to={`/a/${publicId}`} className="text-sm text-muted hover:text-ink">← Back to asset</Link>
      <h1 className="mt-2 text-3xl font-extrabold">Report an issue</h1>
      <form onSubmit={submit} className="mt-5 space-y-5">
        <section className="card space-y-3 p-5">
          <Field label="What is wrong?" hint="Plain words are fine. English, Urdu or Roman Urdu."><textarea className="input" rows={4} required minLength={10} value={complaint} onChange={(e) => setComplaint(e.target.value)} placeholder="The projector display is flickering and sometimes does not detect HDMI." /></Field>
          <button type="button" className="btn btn-ghost w-full" onClick={suggest} disabled={aiState === 'loading'}>
            {aiState === 'loading' ? <><Loader2 className="animate-spin" size={16} /> Analysing your report…</> : <><Sparkles size={16} /> {suggestion ? 'Suggest again' : 'Suggest details with AI'}</>}
          </button>
          {aiState === 'error' && <div role="alert" className="rounded-lg border border-alert/40 p-3 text-sm"><p className="font-semibold text-alert">{aiErr}</p><p className="mt-1 text-muted">AI help is optional. You can retry or fill in the details yourself.</p><button type="button" className="btn btn-ghost mt-2" onClick={suggest}><RefreshCw size={15} /> Retry</button></div>}
        </section>

        {suggestion && (
          <section className="card space-y-3 border-brand/40 p-5" aria-live="polite">
            <div className="flex items-start justify-between gap-2"><p className="flex items-center gap-2 font-bold"><Sparkles size={16} className="text-brand" /> AI suggestions, for your review</p><button type="button" className="btn btn-ghost !px-2.5 !py-1.5 text-xs" onClick={reject}><X size={14} /> Reject</button></div>
            {suggestion.safetyNotice && <p className="flex gap-2 rounded-lg bg-alert/10 p-3 text-sm text-alert"><ShieldAlert size={18} className="shrink-0" />{suggestion.safetyNotice}</p>}
            {suggestion.recurringWarning && <p className="chip tone-warn">{suggestion.recurringWarning}</p>}
            <div className="text-sm"><p className="font-semibold">Possible causes</p><ul className="list-disc pl-5 text-muted">{suggestion.possibleCauses.map((c) => <li key={c}>{c}</li>)}</ul></div>
            <div className="text-sm"><p className="font-semibold">Safe initial checks</p><ul className="list-disc pl-5 text-muted">{suggestion.initialChecks.map((c) => <li key={c}>{c}</li>)}</ul></div>
            <p className="text-xs text-muted">These are suggestions only. Edit the fields below before sending.</p>
          </section>
        )}

        <section className="card space-y-4 p-5">
          <Field label="Title"><input className="input" required minLength={3} value={f.title} onChange={set('title')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><input className="input" required value={f.category} onChange={set('category')} /></Field>
            <Field label="Priority"><select className="input" value={f.priority} onChange={set('priority')}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          </div>
          <Field label="Photos or video (optional)" hint="Up to 4 files, 8 MB each."><input className="input" type="file" accept="image/*,video/*" multiple onChange={(e) => setFiles([...e.target.files].slice(0, 4))} /></Field>
        </section>

        <section className="card space-y-4 p-5">
          <Field label="Your name"><input className="input" required value={f.reporterName} onChange={set('reporterName')} autoComplete="name" /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Email (optional)"><input className="input" type="email" value={f.reporterEmail} onChange={set('reporterEmail')} /></Field><Field label="Phone (optional)"><input className="input" type="tel" value={f.reporterPhone} onChange={set('reporterPhone')} /></Field></div>
        </section>
        <button className="btn btn-primary w-full !py-3" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Send report</button>
      </form>
    </PublicShell>
  );
}
