import { CalendarClock, ChevronDown, CreditCard, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import MapView from '../../components/MapView';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { DOORSTEP_SERVICES } from '../../lib/constants';
import { money } from '../../lib/format';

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
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!position) return undefined;
    let cancelled = false;
    setQuoting(true);
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ kind: 'doorstep', lat: position.lat, lng: position.lng });
      if (vehicleId) qs.set('vehicleId', vehicleId);
      api.get(`/requests/quote?${qs}`)
        .then((r) => !cancelled && setQuote(r))
        .catch(() => !cancelled && setQuote(null))
        .finally(() => !cancelled && setQuoting(false));
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [position, vehicleId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!position) return toast.error('Set your service location on the map');
    if (!quote?.available) return toast.error('No certified garage can reach this location yet');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ serviceCategory: service, scheduledAt: new Date(scheduledAt).toISOString(), lat: position.lat, lng: position.lng, landmark, description, vehicleId })
        .forEach(([k, v]) => v && fd.append(k, v));
      const created = await api.post('/requests/doorstep', fd);
      navigate(`/app/requests/${created.request._id}`); // pay the advance by QR on the request page
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  };

  const label = !position ? 'Waiting for location…' : quoting ? 'Checking garages…' : !quote?.available ? 'No garage in range' : `Continue · pay ${money(quote.amount, quote.currency)}`;

  return (
    <>
      <div className="page-head"><div><h1>{t('nav.doorstep')}</h1><p>Certified mechanics come to your home or office parking.</p></div></div>

      <form onSubmit={submit} className="stack">
        <div className="card">
          <div className="step-head"><span className="num">1</span><h3>Choose a service</h3></div>
          <div className="grid grid-2">
            {DOORSTEP_SERVICES.map(({ key, Icon }) => (
              <button key={key} type="button" onClick={() => setService(key)} className="card flat" aria-pressed={service === key}
                style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', display: 'flex', gap: '0.75rem', alignItems: 'flex-start', borderColor: service === key ? 'var(--brand)' : undefined, background: service === key ? 'var(--brand-soft)' : undefined }}>
                <span className="lead" style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: service === key ? 'var(--brand)' : '#f1f5f9', color: service === key ? '#fff' : 'var(--ink-2)', flexShrink: 0 }}><Icon size={20} /></span>
                <span><b style={{ display: 'block' }}>{t(`service.${key}`)}</b><small>{t(`service.${key}.desc`)}</small></span>
              </button>
            ))}
          </div>
        </div>

        <div className="split even">
          <div className="card">
            <div className="step-head"><span className="num">2</span><h3>Where?</h3></div>
            <MapView center={position || { lat: 27.7172, lng: 85.324 }} zoom={14} onPick={setPosition} markers={position ? [{ id: 'me', ...position, icon: 'doorstep', popup: 'Service location' }] : []} />
            <small className="ic mt"><MapPin size={14} /> Tap the map to adjust the pin</small>
          </div>
          <div className="stack">
            <div className="card stack">
              <div className="step-head" style={{ marginBottom: 0 }}><span className="num">3</span><h3>When?</h3></div>
              <label className="field">Date & time<input type="datetime-local" min={minDateTime()} required value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} /></label>
              <label className="field">Address / parking details<input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="e.g. Office basement B2, Jhamsikhel" /></label>
              <details className="more">
                <summary><span>More details <small>(optional)</small></span><ChevronDown size={18} className="chev" /></summary>
                <div className="body">
                  <label className="field">{t('nav.vehicles')}
                    <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                      <option value="">Default vehicle</option>
                      {vehicles?.vehicles?.map((v) => <option key={v._id} value={v._id}>{t(`vehicle.${v.type}`)} · {v.plate}</option>)}
                    </select>
                  </label>
                  <label className="field">Notes for the mechanic<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
                </div>
              </details>
            </div>

            <div className={`quote ${quote && !quote.available ? 'none' : ''}`} aria-live="polite">
              {quote?.available ? (
                <>
                  <div className="sub">Advance to book</div>
                  <div className="amount">{money(quote.amount, quote.currency)}</div>
                  <div className="sub">Nearest certified garage is <b style={{ color: '#fff' }}>{quote.distanceKm} km</b> away · {money(quote.perKmRate, quote.currency)} per km. Deducted from your final bill.</div>
                </>
              ) : quote ? (
                <><b>No certified garage in range yet</b><span className="sub">You are not charged. Try another location.</span></>
              ) : <span className="sub">{quoting ? 'Checking nearby garages…' : 'Set your location to see the advance.'}</span>}
            </div>
            <div className="sticky-cta">
              <button className="cta" disabled={busy || !quote?.available || !scheduledAt}>
                <CreditCard size={18} /> {busy ? 'Please wait…' : label}
              </button>
            </div>
            <small className="muted ic"><CalendarClock size={14} /> Certified garages send quotes. You choose one and pay the balance after the service.</small>
          </div>
        </div>
      </form>
    </>
  );
}
