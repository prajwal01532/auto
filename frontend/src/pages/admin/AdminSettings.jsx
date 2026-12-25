import { ImageUp, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';

// labels are i18n keys, translated at render time
const FIELDS = [
  ['cx.settings.sec.qr', [
    ['paymentNumber', 'cx.settings.paymentNumber', 'text'],
    ['paymentName', 'cx.settings.paymentName', 'text'],
  ]],
  ['cx.settings.sec.pricing', [
    ['currency', 'cx.settings.currency', 'select', ['NPR', 'INR', 'USD']],
    ['perKmRate', 'cx.settings.perKmRate'],
    ['defaultBaseInspectionRate', 'cx.settings.defaultBaseInspectionRate'],
  ]],
  ['cx.settings.sec.commissions', [
    ['sosCommissionRate', 'cx.settings.sosCommissionRate', 'percent'],
    ['doorstepCommissionRate', 'cx.settings.doorstepCommissionRate', 'percent'],
  ]],
  ['cx.settings.sec.subscriptions', [
    ['monthlyPlanPrice', 'cx.settings.monthlyPlanPrice'],
    ['annualPlanPrice', 'cx.settings.annualPlanPrice'],
  ]],
  ['cx.settings.sec.dispatch', [
    ['minRadiusKm', 'cx.settings.minRadiusKm'],
    ['maxRadiusKm', 'cx.settings.maxRadiusKm'],
    ['defaultRadiusKm', 'cx.settings.defaultRadiusKm'],
    ['offlineDirectoryKm', 'cx.settings.offlineDirectoryKm'],
    ['homeServiceMinRating', 'cx.settings.homeServiceMinRating'],
    ['sosShortcode', 'cx.settings.sosShortcode', 'text'],
  ]],
];

function QrUpload({ wallet, label, current, onSaved }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error(t('cx.settings.qrImageOnly'));
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.put(`/admin/settings/qr/${wallet}`, fd, { timeout: 120000 });
      onSaved(res.settings);
      toast.success(t('cx.settings.qrUpdated').replace('{wallet}', label));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
      <b>{label} QR</b>
      <div className="qr-box" style={{ width: 180 }}>{current?.url ? <img src={current.url} alt={`${label} QR`} /> : <div className="qr-missing"><QrCode size={34} /><small>{t('cx.settings.notUploaded')}</small></div>}</div>
      <label className="upload-row" style={{ width: '100%', justifyContent: 'center' }}>
        <ImageUp size={17} /><span>{busy ? t('cx.settings.uploading') : current?.url ? t('cx.settings.replaceQr') : t('cx.settings.uploadQr')}</span>
        <input type="file" accept="image/*" onChange={upload} disabled={busy} />
      </label>
    </div>
  );
}

export default function AdminSettings() {
  const { t } = useI18n();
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
      toast.success(t('cx.settings.saved'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const qrHelp = t('cx.settings.qrHelp').split('{number}');

  return (
    <>
      <div className="page-head"><div><h1>{t('cx.settings.title')}</h1><p>{t('cx.settings.sub')}</p></div></div>
      <div className="card mb">
        <div className="card-title"><h3><QrCode size={18} /> {t('cx.settings.qrTitle')}</h3></div>
        <p className="muted">{qrHelp[0]}<b>{form.paymentNumber}</b>{qrHelp[1]}</p>
        <div className="grid grid-2">
          <QrUpload wallet="esewa" label="eSewa" current={form.esewaQr} onSaved={(st) => setForm({ ...form, esewaQr: st.esewaQr })} />
          <QrUpload wallet="khalti" label="Khalti" current={form.khaltiQr} onSaved={(st) => setForm({ ...form, khaltiQr: st.khaltiQr })} />
        </div>
      </div>
      <form onSubmit={save} className="grid grid-2">
        {FIELDS.map(([section, fields]) => (
          <div key={section} className="card stack">
            <h3>{t(section)}</h3>
            {fields.map(([k, label, type, options]) => (
              <label key={k} className="field">{t(label)}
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
        <div><button className="btn primary lg" disabled={busy}>{busy ? t('cx.settings.saving') : t('cx.settings.save')}</button></div>
      </form>
    </>
  );
}
