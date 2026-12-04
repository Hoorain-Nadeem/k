import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import Label from '../components/Label';
import { Spinner, ErrorBox } from '../components/ui';

// One label (?ids=abc) or a bulk sheet (?ids=a,b,c), print-ready.
export default function Labels() {
  const [sp] = useSearchParams();
  const ids = (sp.get('ids') || '').split(',').filter(Boolean);
  const [labels, setLabels] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    Promise.all(ids.map((id) => api.get(`/assets/${id}/qr`).then((r) => r.data))).then(setLabels).catch((e) => setErr(errMsg(e)));
  }, [sp]); // eslint-disable-line
  if (err) return <div className="p-6"><ErrorBox message={err} /></div>;
  if (!labels) return <Spinner />;
  return (
    <div className="p-4 sm:p-8">
      <div className="no-print mb-6 flex items-center justify-between">
        <Link to="/app/assets" className="btn btn-ghost"><ArrowLeft size={16} /> Back</Link>
        <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Print {labels.length > 1 ? 'label sheet' : 'label'}</button>
      </div>
      <div className="print-area flex flex-wrap gap-4">{labels.map((l) => <Label key={l.url} data={l} />)}</div>
    </div>
  );
}
