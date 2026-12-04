import { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errMsg } from '../lib/api';
import { Field } from './ui';
import { ASSET_STATUS, CONDITIONS, cap, toInputDate } from '../lib/meta';

const blank = { assetCode: '', name: '', category: '', location: '', model: '', serialNumber: '', condition: 'good', purchaseDate: '', lastServiceDate: '', nextServiceDate: '', assignedTechnician: '', notes: '' };

export default function AssetForm({ asset, categories = [], onClose, onSaved }) {
  const edit = Boolean(asset);
  const [f, setF] = useState(edit ? { ...blank, ...asset, assignedTechnician: asset.assignedTechnician?._id || '', purchaseDate: toInputDate(asset.purchaseDate), lastServiceDate: toInputDate(asset.lastServiceDate), nextServiceDate: toInputDate(asset.nextServiceDate) } : blank);
  const [techs, setTechs] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { api.get('/users', { params: { role: 'technician' } }).then((r) => setTechs(r.data.users)).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (f.lastServiceDate && f.nextServiceDate && f.nextServiceDate < f.lastServiceDate) return toast.error('Next service date cannot be before the last service date');
    setBusy(true);
    try {
      const body = { ...f }; delete body._id; delete body.publicUrl; delete body.publicId; delete body.createdAt; delete body.updatedAt; delete body.__v; delete body.createdBy;
      if (!edit) delete body.status;
      const { data } = edit ? await api.put(`/assets/${asset._id}`, body) : await api.post('/assets', body);
      toast.success(edit ? 'Asset updated' : 'Asset registered. QR code is ready.');
      onSaved(data.asset);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={edit ? 'Edit asset' : 'Register asset'}>
      <form onSubmit={submit} className="card my-8 w-full max-w-2xl p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-2xl font-extrabold">{edit ? 'Edit asset' : 'Register asset'}</h2><button type="button" onClick={onClose} className="btn btn-ghost !p-2" aria-label="Close"><X size={18} /></button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Asset code" hint="Unique. Printed on the label."><input className="input font-mono uppercase" required value={f.assetCode} onChange={set('assetCode')} placeholder="PROJ-001" /></Field>
          <Field label="Name"><input className="input" required value={f.name} onChange={set('name')} placeholder="Classroom Projector 01" /></Field>
          <Field label="Category"><input className="input" required list="cats" value={f.category} onChange={set('category')} placeholder="Projector" /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Location"><input className="input" required value={f.location} onChange={set('location')} placeholder="Block A, Room 12" /></Field>
          <Field label="Model"><input className="input" value={f.model} onChange={set('model')} /></Field>
          <Field label="Serial number" hint="Private. Never shown on the public page."><input className="input" value={f.serialNumber} onChange={set('serialNumber')} /></Field>
          <Field label="Condition"><select className="input" value={f.condition} onChange={set('condition')}>{CONDITIONS.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</select></Field>
          {edit && <Field label="Status"><select className="input" value={f.status} onChange={set('status')}>{Object.entries(ASSET_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>}
          <Field label="Assigned technician"><select className="input" value={f.assignedTechnician} onChange={set('assignedTechnician')}><option value="">None</option>{techs.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select></Field>
          <Field label="Purchase date"><input type="date" className="input" value={f.purchaseDate} onChange={set('purchaseDate')} /></Field>
          <Field label="Last service"><input type="date" className="input" value={f.lastServiceDate} onChange={set('lastServiceDate')} /></Field>
          <Field label="Next service due"><input type="date" className="input" value={f.nextServiceDate} min={f.lastServiceDate || undefined} onChange={set('nextServiceDate')} /></Field>
          <Field label="Private notes" className="sm:col-span-2" hint="Visible to staff only."><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}{edit ? 'Save changes' : 'Register asset'}</button></div>
      </form>
    </div>
  );
}
