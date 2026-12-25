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

/** Translated KYC status word, falling back to the raw value. */
const kycLabel = (t, s) => { const v = t(`gb.kyc.${s}`); return v === `gb.kyc.${s}` ? s : v; };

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
    if (!pin) return toast.error(t('gb.profile.err.pin'));
    if (!confirmed) return toast.error(t('gb.profile.err.confirm'));
    if (!form.specializations.length) return toast.error(t('gb.profile.err.spec'));
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ ...form, specializations: form.specializations.join(','), lat: pin.lat, lng: pin.lng, mapsLink }).forEach(([k, v]) => fd.append(k, v));
      if (files.citizenship) fd.append('citizenship', files.citizenship);
      if (files.panVat) fd.append('panVat', files.panVat);
      files.storefront.forEach((f) => fd.append('storefront', f));
      const res = await api.post('/garages/register', fd, { timeout: 120000 });
      setGarage(res.garage);
      toast.success(t('gb.profile.kycSent'));
      navigate('/garage');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (garage.kycStatus === 'verified' && movedKm >= 0.3 && !window.confirm(t('gb.profile.confirmMove').replace('{km}', movedKm.toFixed(1)))) return;
    setBusy(true);
    try {
      const { name, phone, address, highway, baseInspectionRate, specializations } = form;
      const res = await api.patch('/garages/me', { name, phone, address, highway, baseInspectionRate: Number(baseInspectionRate), specializations, mapsLink, ...(pin && { lat: pin.lat, lng: pin.lng }) });
      setGarage(res.garage);
      toast.success(res.garage.kycStatus === 'pending' && garage.kycStatus === 'verified' ? t('gb.profile.savedReverify') : t('gb.profile.updated'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const [locHintPre, locHintPost] = t('gb.profile.locHint').split('{garage}');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isNew ? t('gb.profile.registerTitle') : t('nav.profile')}</h1>
          <p>{isNew ? t('gb.profile.registerSub') : t('gb.profile.sub')}</p>
        </div>
        {garage && <StatusBadge status={garage.kycStatus} />}
      </div>
      {garage?.kycNote && <div className={`banner ${garage.kycStatus === 'verified' ? 'ok' : 'danger'} mb`}>{t('gb.profile.adminNote').replace('{note}', garage.kycNote)}</div>}

      <form onSubmit={canResubmit ? submitKyc : saveProfile} className="split">
        <div className="stack">
          <div className="card stack">
            <h3>{t('gb.profile.business')}</h3>
            <div className="form-grid">
              <label className="field">{t('gb.profile.name')}<input required value={form.name} onChange={set('name')} /></label>
              <label className="field">{t('gb.profile.owner')}<input required value={form.ownerFullName} onChange={set('ownerFullName')} disabled={!canResubmit} /></label>
              <label className="field">{t('gb.profile.phone')}<input required value={form.phone} onChange={set('phone')} pattern="9[6-9]\d{8}" /></label>
              <label className="field">{t('gb.profile.rate')}<input type="number" min="0" value={form.baseInspectionRate} onChange={set('baseInspectionRate')} /></label>
              <label className="field">{t('gb.profile.address')}<input value={form.address} onChange={set('address')} placeholder={t('gb.profile.addressPh')} /></label>
              <label className="field">{t('gb.profile.highway')}
                <select value={form.highway} onChange={set('highway')}>
                  <option value="">{t('gb.profile.select')}</option>
                  {HIGHWAYS.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
            </div>
            <div className="field">{t('gb.profile.specs')}
              <div className="chips">
                {SPECIALIZATIONS.map((s) => <button type="button" key={s} className={`chip ${form.specializations.includes(s) ? 'on' : ''}`} onClick={() => toggleSpec(s)}>{t(`spec.${s}`)}</button>)}
              </div>
            </div>
          </div>
          <div className="card stack">
            <div>
              <h3 className="ic"><MapPin size={18} />{t('gb.profile.location')}</h3>
              <p className="muted" style={{ margin: 0 }}>{locHintPre}<b>{t('gb.profile.locHintGarage')}</b>{locHintPost}</p>
            </div>
            <LocationPicker pin={pin} onPin={setPin} mapsLink={mapsLink} onMapsLink={setMapsLink} label={form.name || t('gb.profile.yourGarage')} />
            {canResubmit && (
              <label className="row nowrap" style={{ gap: 8, alignItems: 'flex-start' }}>
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: 3 }} />
                <span>{t('gb.profile.confirmPin')}</span>
              </label>
            )}
            {!canResubmit && garage?.kycStatus === 'verified' && movedKm >= 0.3 && <div className="banner warn">{t('gb.profile.moveWarn').replace('{km}', movedKm.toFixed(1))}</div>}
          </div>
        </div>

        <div className="card stack">
          <h3>{t('gb.profile.docs')}</h3>
          {canResubmit ? (
            <>
              <label className="field">{t('gb.profile.citNo')}<input required value={form.citizenshipNumber} onChange={set('citizenshipNumber')} /></label>
              <label className="field">{t('gb.profile.citFile')}
                <input type="file" accept="image/*,application/pdf" required={!garage?.documents?.citizenship} onChange={(e) => setFiles({ ...files, citizenship: e.target.files[0] })} />
              </label>
              <label className="field">{t('gb.profile.panNo')}<input required value={form.panVatNumber} onChange={set('panVatNumber')} /></label>
              <label className="field">{t('gb.profile.panFile')}
                <input type="file" accept="image/*,application/pdf" required={!garage?.documents?.panVat} onChange={(e) => setFiles({ ...files, panVat: e.target.files[0] })} />
              </label>
              <label className="field">{t('gb.profile.storefrontFiles')}
                <input type="file" accept="image/*" multiple required={!garage?.documents?.storefront?.length} onChange={(e) => setFiles({ ...files, storefront: Array.from(e.target.files).slice(0, 5) })} />
              </label>
              <small>{t('gb.profile.fileHint')}</small>
              <button className="btn primary lg" disabled={busy}>{busy ? t('gb.profile.uploading') : isNew ? t('gb.profile.submit') : t('gb.profile.resubmit')}</button>
            </>
          ) : (
            <>
              <p>{t('gb.profile.citizenship')}: <b>{garage.citizenshipNumber}</b><br />PAN/VAT: <b>{garage.panVatNumber}</b></p>
              <div className="thumbs">
                <DocLink file={garage.documents?.citizenship} label={t('gb.profile.citizenship')} />
                <DocLink file={garage.documents?.panVat} label="PAN/VAT" />
                {garage.documents?.storefront?.map((f, i) => <DocLink key={i} file={f} label={t('gb.profile.storefront')} />)}
              </div>
              <small>{t('gb.profile.locked').replace('{status}', kycLabel(t, garage.kycStatus))}</small>
              <button className="btn primary" disabled={busy}>{busy ? t('gb.saving') : t('save')}</button>
            </>
          )}
        </div>
      </form>
    </>
  );
}
