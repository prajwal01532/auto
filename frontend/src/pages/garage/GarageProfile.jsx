import { FileText, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import LocationPicker from '../../components/LocationPicker';
import { StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { kmBetween } from '../../lib/format';
import api from '../../lib/api';
import { HIGHWAYS, SPECIALIZATIONS } from '../../lib/constants';

const DocLink = ({ file, label }) =>
  file?.url ? (
    <a href={file.url} target="_blank" rel="noreferrer">
      {/\.pdf$/i.test(file.url) ? <div className="doc"><FileText size={16} />&nbsp;{label}</div> : <img src={file.url} alt={label} />}
    </a>
  ) : null;

export default function GarageProfile() {
  const { garage, setGarage, user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const isNew = !garage;
  const canResubmit = isNew || ['rejected', 'suspended'].includes(garage?.kycStatus) || !garage?.documents?.citizenship;
  const [form, setForm] = useState({
    name: '', ownerFullName: user?.name || '', phone: user?.phone || '', address: '', highway: '',
    citizenshipNumber: '', panVatNumber: '', baseInspectionRate: 300, specializations: [],
  });
  const [pin, setPin] = useState(null);
  const [mapsLink, setMapsLink] = useState('');
  const [confirmed, setConfirmed] = useState(!isNew);
  const [files, setFiles] = useState({ citizenship: null, panVat: null, storefront: [] });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (garage) {
      setForm({
        name: garage.name, ownerFullName: garage.ownerFullName, phone: garage.phone, address: garage.address || '', highway: garage.highway || '',
        citizenshipNumber: garage.citizenshipNumber || '', panVatNumber: garage.panVatNumber || '', baseInspectionRate: garage.baseInspectionRate, specializations: garage.specializations || [],
      });
      setPin({ lat: garage.location.coordinates[1], lng: garage.location.coordinates[0] });
      setMapsLink(garage.mapsLink || '');
    }
  }, [garage]);
  const savedPin = garage ? { lat: garage.location.coordinates[1], lng: garage.location.coordinates[0] } : null;
  const movedKm = savedPin && pin ? kmBetween(savedPin, pin) : 0;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleSpec = (s) => setForm({ ...form, specializations: form.specializations.includes(s) ? form.specializations.filter((x) => x !== s) : [...form.specializations, s] });

  const submitKyc = async (e) => {
    e.preventDefault();
    if (!pin) return toast.error('Pin your garage on the map');
    if (!confirmed) return toast.error('Confirm the pin is at your garage');
    if (!form.specializations.length) return toast.error('Choose at least one specialization');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ ...form, specializations: form.specializations.join(','), lat: pin.lat, lng: pin.lng, mapsLink }).forEach(([k, v]) => fd.append(k, v));
      if (files.citizenship) fd.append('citizenship', files.citizenship);
      if (files.panVat) fd.append('panVat', files.panVat);
      files.storefront.forEach((f) => fd.append('storefront', f));
      const res = await api.post('/garages/register', fd, { timeout: 120000 });
      setGarage(res.garage);
      toast.success('KYC submitted. Our team will verify your documents.');
      navigate('/garage');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (garage.kycStatus === 'verified' && movedKm >= 0.3 && !window.confirm(`You moved your garage pin ${movedKm.toFixed(1)} km. Your garage will go offline until our team re-verifies the new location. Continue?`)) return;
    setBusy(true);
    try {
      const { name, phone, address, highway, baseInspectionRate, specializations } = form;
      const res = await api.patch('/garages/me', { name, phone, address, highway, baseInspectionRate: Number(baseInspectionRate), specializations, mapsLink, ...(pin && { lat: pin.lat, lng: pin.lng }) });
      setGarage(res.garage);
      toast.success(res.garage.kycStatus === 'pending' && garage.kycStatus === 'verified' ? 'Saved. New location sent for re-verification.' : 'Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isNew ? 'Register your garage' : t('nav.profile')}</h1>
          <p>{isNew ? 'Complete multi-document KYC. Only verified garages appear to travelers.' : 'Keep your details and storefront pin accurate.'}</p>
        </div>
        {garage && <StatusBadge status={garage.kycStatus} />}
      </div>
      {garage?.kycNote && <div className={`banner ${garage.kycStatus === 'verified' ? 'ok' : 'danger'} mb`}>Admin note: {garage.kycNote}</div>}

      <form onSubmit={canResubmit ? submitKyc : saveProfile} className="split">
        <div className="stack">
          <div className="card stack">
            <h3>Business details</h3>
            <div className="form-grid">
              <label className="field">Garage name<input required value={form.name} onChange={set('name')} /></label>
              <label className="field">Owner full name<input required value={form.ownerFullName} onChange={set('ownerFullName')} disabled={!canResubmit} /></label>
              <label className="field">Dispatch phone<input required value={form.phone} onChange={set('phone')} pattern="9[6-9]\d{8}" /></label>
              <label className="field">Base inspection rate (NPR)<input type="number" min="0" value={form.baseInspectionRate} onChange={set('baseInspectionRate')} /></label>
              <label className="field">Address<input value={form.address} onChange={set('address')} placeholder="e.g. Mugling Bazaar, Chitwan" /></label>
              <label className="field">Highway / corridor
                <select value={form.highway} onChange={set('highway')}>
                  <option value="">— Select —</option>
                  {HIGHWAYS.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
            </div>
            <div className="field">Specializations
              <div className="chips">
                {SPECIALIZATIONS.map((s) => <button type="button" key={s} className={`chip ${form.specializations.includes(s) ? 'on' : ''}`} onClick={() => toggleSpec(s)}>{t(`spec.${s}`)}</button>)}
              </div>
            </div>
          </div>
          <div className="card stack">
            <div>
              <h3 className="ic"><MapPin size={18} />Exact garage location</h3>
              <p className="muted" style={{ margin: 0 }}>Pin where the <b>garage</b> is, not where you live. Travelers are matched and charged by this distance, and our team checks it before approval.</p>
            </div>
            <LocationPicker pin={pin} onPin={setPin} mapsLink={mapsLink} onMapsLink={setMapsLink} label={form.name || 'Your garage'} />
            {canResubmit && (
              <label className="row nowrap" style={{ gap: 8, alignItems: 'flex-start' }}>
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: 3 }} />
                <span>I confirm this pin is exactly at my garage entrance.</span>
              </label>
            )}
            {!canResubmit && garage?.kycStatus === 'verified' && movedKm >= 0.3 && <div className="banner warn">Moving the pin {movedKm.toFixed(1)} km sends your garage for re-verification.</div>}
          </div>
        </div>

        <div className="card stack">
          <h3>KYC documents</h3>
          {canResubmit ? (
            <>
              <label className="field">Citizenship / National ID number<input required value={form.citizenshipNumber} onChange={set('citizenshipNumber')} /></label>
              <label className="field">Citizenship / National ID (photo or PDF)
                <input type="file" accept="image/*,application/pdf" required={!garage?.documents?.citizenship} onChange={(e) => setFiles({ ...files, citizenship: e.target.files[0] })} />
              </label>
              <label className="field">PAN / VAT number<input required value={form.panVatNumber} onChange={set('panVatNumber')} /></label>
              <label className="field">PAN / VAT registration certificate
                <input type="file" accept="image/*,application/pdf" required={!garage?.documents?.panVat} onChange={(e) => setFiles({ ...files, panVat: e.target.files[0] })} />
              </label>
              <label className="field">Storefront & tools photos (up to 5)
                <input type="file" accept="image/*" multiple required={!garage?.documents?.storefront?.length} onChange={(e) => setFiles({ ...files, storefront: Array.from(e.target.files).slice(0, 5) })} />
              </label>
              <small>Max 5 MB per file. Documents are only visible to the Sahayog Auto verification team.</small>
              <button className="btn primary lg" disabled={busy}>{busy ? 'Uploading…' : isNew ? 'Submit for verification' : 'Resubmit KYC'}</button>
            </>
          ) : (
            <>
              <p>Citizenship: <b>{garage.citizenshipNumber}</b><br />PAN/VAT: <b>{garage.panVatNumber}</b></p>
              <div className="thumbs">
                <DocLink file={garage.documents?.citizenship} label="Citizenship" />
                <DocLink file={garage.documents?.panVat} label="PAN/VAT" />
                {garage.documents?.storefront?.map((f, i) => <DocLink key={i} file={f} label="Storefront" />)}
              </div>
              <small>Documents are locked while {garage.kycStatus}. Contact support to change them.</small>
              <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : t('save')}</button>
            </>
          )}
        </div>
      </form>
    </>
  );
}
