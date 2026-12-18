import { ImageUp, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';

const FIELDS = [
  ['QR payments (eSewa / Khalti)', [
    ['paymentNumber', 'Wallet number (eSewa & Khalti ID)', 'text'],
    ['paymentName', 'Account holder name (shown to payers)', 'text'],
  ]],
  ['Pricing', [
    ['currency', 'Currency', 'select', ['NPR', 'INR', 'USD']],
    ['perKmRate', 'Travel fee per km'],
    ['defaultBaseInspectionRate', 'Default base inspection rate'],
  ]],
  ['Commissions', [
    ['sosCommissionRate', 'SOS commission (%)', 'percent'],
    ['doorstepCommissionRate', 'Doorstep commission (%)', 'percent'],
  ]],
  ['Garage subscriptions', [
    ['monthlyPlanPrice', 'Monthly plan price'],
    ['annualPlanPrice', 'Annual Pro plan price'],
  ]],
  ['Dispatch', [
    ['minRadiusKm', 'Min SOS radius (km)'],
    ['maxRadiusKm', 'Max SOS radius (km)'],
    ['defaultRadiusKm', 'Default SOS radius (km)'],
    ['offlineDirectoryKm', 'Offline cached directory radius (km)'],
    ['homeServiceMinRating', 'Min rating for home-service certification'],
    ['sosShortcode', 'Emergency SMS shortcode', 'text'],
  ]],
];

function QrUpload({ wallet, label, current, onSaved }) {
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Upload the QR as an image');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.put(`/admin/settings/qr/${wallet}`, fd, { timeout: 120000 });
      onSaved(res.settings);
      toast.success(`${label} QR updated`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
      <b>{label} QR</b>
      <div className="qr-box" style={{ width: 180 }}>{current?.url ? <img src={current.url} alt={`${label} QR`} /> : <div className="qr-missing"><QrCode size={34} /><small>Not uploaded</small></div>}</div>
      <label className="upload-row" style={{ width: '100%', justifyContent: 'center' }}>
        <ImageUp size={17} /><span>{busy ? 'Uploading…' : current?.url ? 'Replace QR' : 'Upload QR'}</span>
        <input type="file" accept="image/*" onChange={upload} disabled={busy} />
      </label>
    </div>
  );
}

export default function AdminSettings() {
  const { data } = useApi('/settings/public');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data.settings); }, [data]);
  if (!form) return <Spinner />;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {};
      FIELDS.flatMap(([, f]) => f).forEach(([k, , type]) => { body[k] = type === 'select' || type === 'text' ? form[k] : Number(form[k]); });
      const res = await api.put('/admin/settings', body);
      setForm(res.settings);
      toast.success('Settings saved — applied to new requests immediately');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head"><div><h1>Dynamic Pricing & Localization</h1><p>Admin-configurable tariffs, commissions, subscription tiers and currency.</p></div></div>
      <div className="card mb">
        <div className="card-title"><h3><QrCode size={18} /> Payment QR codes</h3></div>
        <p className="muted">Open your eSewa and Khalti apps, take a screenshot of your "Receive money" QR for <b>{form.paymentNumber}</b>, and upload it here. Travelers and garages scan it to pay.</p>
        <div className="grid grid-2">
          <QrUpload wallet="esewa" label="eSewa" current={form.esewaQr} onSaved={(st) => setForm({ ...form, esewaQr: st.esewaQr })} />
          <QrUpload wallet="khalti" label="Khalti" current={form.khaltiQr} onSaved={(st) => setForm({ ...form, khaltiQr: st.khaltiQr })} />
        </div>
      </div>
      <form onSubmit={save} className="grid grid-2">
        {FIELDS.map(([section, fields]) => (
          <div key={section} className="card stack">
            <h3>{section}</h3>
            {fields.map(([k, label, type, options]) => (
              <label key={k} className="field">{label}
                {type === 'select' ? (
                  <select value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}>{options.map((o) => <option key={o}>{o}</option>)}</select>
                ) : type === 'percent' ? (
                  <input type="number" step="0.5" min="0" max="50" value={Math.round(form[k] * 1000) / 10} onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) / 100 })} />
                ) : (
                  <input type={type === 'text' ? 'text' : 'number'} step="any" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                )}
              </label>
            ))}
          </div>
        ))}
        <div><button className="btn primary lg" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </>
  );
}
