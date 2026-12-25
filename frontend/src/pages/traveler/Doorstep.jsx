import { CalendarClock, Check, ChevronDown, Clock, CreditCard, MapPin, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { CarScene } from '../../components/DoorstepShowcase';
import MapView from '../../components/MapView';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { DOORSTEP_SERVICES } from '../../lib/constants';
import { money } from '../../lib/format';

const MIN_LEAD_MS = 2 * 3600000; // bookings start at least 2 hours from now
const pad = (n) => String(n).padStart(2, '0');
/** Date → the "YYYY-MM-DDTHH:mm" string a datetime-local input uses (local time). */
const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const minDateTime = () => toLocalInput(new Date(Date.now() + MIN_LEAD_MS));

/** A few ready-made times: later today (if possible), tomorrow morning/afternoon, and the coming Saturday. */
function quickSlots() {
  const now = new Date();
  const earliest = new Date(now.getTime() + MIN_LEAD_MS);
  const at = (days, hour) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };
  const slots = [];
  const today = new Date(earliest);
  if (today.getMinutes() || today.getSeconds()) today.setHours(today.getHours() + 1, 0, 0, 0);
  if (today.getDate() === now.getDate() && today.getHours() <= 18) slots.push({ d: today, day: 'today' });
  slots.push({ d: at(1, 9), day: 'tomorrow' }, { d: at(1, 14), day: 'tomorrow' });
  const toSaturday = (6 - now.getDay() + 7) % 7 || 7;
  if (toSaturday >= 2) slots.push({ d: at(toSaturday, 10), day: 'other' });
  return slots.filter((s) => s.d >= earliest);
}

export default function Doorstep() {
  const { t, lang } = useI18n();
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
  const slots = useMemo(() => quickSlots(), []);
  const locale = lang === 'ne' ? 'ne-NP' : 'en-GB';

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
    if (!position) return toast.error(t('book.errLoc'));
    if (!quote?.available) return toast.error(t('book.errGarage'));
    if (!scheduledAt) return toast.error(t('book.pickTime'));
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

  const timeLabel = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const slotLabel = (s) => `${s.day === 'today' ? t('book.today') : s.day === 'tomorrow' ? t('book.tomorrow') : s.d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(s.d)}`;
  const when = scheduledAt ? new Date(scheduledAt) : null;
  const whenText = when && !Number.isNaN(when.getTime()) ? `${when.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(when)}` : null;

  const done = [true, Boolean(position), Boolean(whenText), Boolean(quote?.available)];
  const ServiceIcon = DOORSTEP_SERVICES.find((s) => s.key === service)?.Icon || Wrench;
  const label = !position ? t('book.waitLoc') : quoting ? t('book.checking') : !quote?.available ? t('book.noGarage') : !scheduledAt ? t('book.pickTime') : t('book.continue').replace('{amount}', money(quote.amount, quote.currency));

  return (
    <>
      <div className="page-head"><div><h1>{t('nav.doorstep')}</h1><p>{t('book.sub')}</p></div></div>

      {/* booking checklist: fills in as each part is done */}
      <ol className="bk-steps" aria-label={t('book.summary')}>
        {['s1', 's2', 's3', 's4'].map((k, i) => (
          <li key={k} className={done[i] ? 'done' : done.slice(0, i).every(Boolean) ? 'now' : ''}>
            <span className="bk-dot">{done[i] ? <Check size={14} /> : i + 1}</span>
            <span>{t(`book.${k}`)}</span>
          </li>
        ))}
      </ol>

      <form onSubmit={submit} className="stack">
        <div className="card">
          <div className="step-head"><span className="num">1</span><h3>{t('book.choose')}</h3></div>
          <div className="bk-service">
            <div className="bk-options" role="radiogroup" aria-label={t('book.choose')}>
              {DOORSTEP_SERVICES.map(({ key, Icon }) => (
                <button key={key} type="button" role="radio" aria-checked={service === key} className={`bk-option${service === key ? ' on' : ''}`} onClick={() => setService(key)}>
                  <span className="ico"><Icon size={20} /></span>
                  <span className="txt"><b>{t(`service.${key}`)}</b><small>{t(`service.${key}.desc`)}</small></span>
                  <span className="bk-radio" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="bk-car">
              <small className="bk-car-title"><Wrench size={14} /> {t('book.checks')}</small>
              <CarScene key={service} service={service} t={t} />
            </div>
          </div>
        </div>

        <div className="split even">
          <div className="card">
            <div className="step-head"><span className="num">2</span><h3>{t('book.where')}</h3></div>
            <MapView center={position || { lat: 27.7172, lng: 85.324 }} zoom={14} onPick={setPosition} markers={position ? [{ id: 'me', ...position, icon: 'doorstep', popup: t('book.pinned') }] : []} />
            <small className="ic mt"><MapPin size={14} /> {t('book.pin')}</small>
            <label className="field mt">{t('book.address')}<input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder={t('book.addressPh')} /></label>
          </div>

          <div className="stack">
            <div className="card stack">
              <div className="step-head" style={{ marginBottom: 0 }}><span className="num">3</span><h3>{t('book.when')}</h3></div>
              {slots.length > 0 && (
                <div>
                  <small className="muted">{t('book.quick')}</small>
                  <div className="bk-slots">
                    {slots.map((s) => {
                      const v = toLocalInput(s.d);
                      return (
                        <button key={v} type="button" className={`bk-slot${scheduledAt === v ? ' on' : ''}`} aria-pressed={scheduledAt === v} onClick={() => setScheduledAt(v)}>
                          <Clock size={14} /> {slotLabel(s)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <label className="field">{t('book.custom')}<input type="datetime-local" min={minDateTime()} required value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} /></label>
              <details className="more">
                <summary><span>{t('book.more')} <small>{t('book.optional')}</small></span><ChevronDown size={18} className="chev" /></summary>
                <div className="body">
                  <label className="field">{t('nav.vehicles')}
                    <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                      <option value="">{t('book.defaultVehicle')}</option>
                      {vehicles?.vehicles?.map((v) => <option key={v._id} value={v._id}>{t(`vehicle.${v.type}`)} · {v.plate}</option>)}
                    </select>
                  </label>
                  <label className="field">{t('book.notes')}<textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} /></label>
                </div>
              </details>
            </div>

            {/* summary of everything chosen, so nothing is a surprise before paying */}
            <div className="card bk-summary" aria-live="polite">
              <h3>{t('book.summary')}</h3>
              <ul>
                <li className="done"><span className="ico"><ServiceIcon size={16} /></span><span><small>{t('book.s1')}</small><b>{t(`service.${service}`)}</b></span></li>
                <li className={position ? 'done' : ''}><span className="ico"><MapPin size={16} /></span><span><small>{t('book.s2')}</small><b>{landmark || (position ? t('book.pinned') : t('book.notSet'))}</b></span></li>
                <li className={whenText ? 'done' : ''}><span className="ico"><CalendarClock size={16} /></span><span><small>{t('book.s3')}</small><b>{whenText || t('book.notSet')}</b></span></li>
                <li className={quote?.available ? 'done' : ''}><span className="ico"><CreditCard size={16} /></span><span><small>{t('book.advance')}</small><b>{quote?.available ? money(quote.amount, quote.currency) : quoting ? t('book.checking') : '—'}</b></span></li>
              </ul>
              <div className={`quote ${quote && !quote.available ? 'none' : ''}`}>
                {quote?.available ? (
                  <span className="sub">{t('book.advanceNote').replace('{km}', quote.distanceKm).replace('{rate}', money(quote.perKmRate, quote.currency))}</span>
                ) : quote ? (
                  <><b>{t('book.noGarage')}</b><span className="sub">{t('book.noCharge')}</span></>
                ) : <span className="sub">{quoting ? t('book.checking') : t('book.setLocation')}</span>}
              </div>
            </div>

            <div className="sticky-cta">
              <button className="cta" disabled={busy || !quote?.available || !scheduledAt}>
                <CreditCard size={18} /> {busy ? t('book.wait') : label}
              </button>
            </div>
            <small className="muted ic"><CalendarClock size={14} /> {t('book.footer')}</small>
          </div>
        </div>
      </form>
    </>
  );
}
