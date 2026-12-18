import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import MapView from '../../components/MapView';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { DOORSTEP_SERVICES } from '../../lib/constants';

const minDateTime = () => {
  const d = new Date(Date.now() + 2 * 3600000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function Doorstep() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { position, setPosition } = useGeolocation();
  const { data: vehicles } = useApi('/vehicles');
  const [service, setService] = useState('periodic_servicing');
  const [scheduledAt, setScheduledAt] = useState('');
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!position) return toast.error('Set your service location on the map');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ serviceCategory: service, scheduledAt: new Date(scheduledAt).toISOString(), lat: position.lat, lng: position.lng, landmark, description, vehicleId })
        .forEach(([k, v]) => v && fd.append(k, v));
      const res = await api.post('/requests/doorstep', fd);
      toast.success(`Booking sent to ${res.notifiedGarages} certified garages`);
      navigate(`/app/requests/${res.request._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head"><div><h1>🏠 {t('nav.doorstep')}</h1><p>Certified top-rated mechanics come to your home or office parking.</p></div></div>
      <div className="grid grid-4 mb">
        {DOORSTEP_SERVICES.map((s) => (
          <button key={s.key} type="button" className="card" onClick={() => setService(s.key)} style={{ textAlign: 'left', cursor: 'pointer', borderColor: service === s.key ? 'var(--brand)' : undefined, background: service === s.key ? 'var(--brand-soft)' : undefined, font: 'inherit' }}>
            <div style={{ fontSize: '1.8rem' }}>{s.icon}</div>
            <h3>{t(`service.${s.key}`)}</h3>
            <small>{t(`service.${s.key}.desc`)}</small>
          </button>
        ))}
      </div>
      <form className="split" onSubmit={submit}>
        <div className="card">
          <h3>Service location</h3>
          <p className="muted">Tap the map to adjust where the mechanic should come.</p>
          <MapView center={position || { lat: 27.7172, lng: 85.324 }} zoom={14} onPick={setPosition} markers={position ? [{ id: 'me', ...position, icon: 'doorstep', popup: 'Service location' }] : []} />
        </div>
        <div className="card stack">
          <label className="field">Date & time<input type="datetime-local" min={minDateTime()} required value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} /></label>
          <label className="field">{t('nav.vehicles')}
            <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">Default vehicle</option>
              {vehicles?.vehicles?.map((v) => <option key={v._id} value={v._id}>{t(`vehicle.${v.type}`)} · {v.plate}</option>)}
            </select>
          </label>
          <label className="field">Address / parking details<input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="e.g. Office basement B2, Jhamsikhel" /></label>
          <label className="field">Notes for the mechanic<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          <button className="btn primary lg" disabled={busy}>{busy ? t('loading') : 'Request quotes'}</button>
          <small>Certified garages send upfront quotes. You choose and pay after the service.</small>
        </div>
      </form>
    </>
  );
}
