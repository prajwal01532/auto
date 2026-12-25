import { AlertTriangle, CreditCard, LocateFixed, MapPin, Navigation, Radio, SlidersHorizontal, Siren, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Modal } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { SOS_ISSUES } from '../../lib/constants';
import { money } from '../../lib/format';

export const OFFLINE_CACHE_KEY = 'sahayog_offline_directory';

export default function SosHome() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { position, setPosition, error: geoError, loading: locating, locate } = useGeolocation();
  const { data: settingsRes } = useApi('/settings/public');
  const { data: vehiclesRes } = useApi('/vehicles');
  const { data: activeRes } = useApi('/requests/mine?kind=sos&active=true');
  const settings = settingsRes?.settings;
  const [issue, setIssue] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [photo, setPhoto] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const active = activeRes?.requests?.[0];

  useEffect(() => { if (settings) setRadiusKm(settings.defaultRadiusKm); }, [settings]);
  useEffect(() => {
    const def = vehiclesRes?.vehicles?.find((v) => v.isDefault) || vehiclesRes?.vehicles?.[0];
    if (def) setVehicleId(def._id);
  }, [vehiclesRes]);

  // Nearby garages for the map, and keep the offline directory cache fresh.
  useEffect(() => {
    if (!position) return;
    const { lat, lng } = position;
    api.get(`/garages/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`).then((r) => setNearby(r.garages)).catch(() => {});
    api.get(`/garages/offline-directory?lat=${lat}&lng=${lng}`)
      .then((r) => localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(r)))
      .catch(() => {});
  }, [position, radiusKm]);

  // Live price: nearest verified garage + advance (per-km rate).
  useEffect(() => {
    if (!position) return undefined;
    let cancelled = false;
    setQuoting(true);
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ kind: 'sos', lat: position.lat, lng: position.lng, radiusKm });
      if (vehicleId) qs.set('vehicleId', vehicleId);
      if (issue) qs.set('issueType', issue);
      api.get(`/requests/quote?${qs}`)
        .then((r) => !cancelled && setQuote(r))
        .catch(() => !cancelled && setQuote(null))
        .finally(() => !cancelled && setQuoting(false));
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [position, radiusKm, vehicleId, issue]);

  const widen = () => settings && setRadiusKm(settings.maxRadiusKm);
  const canWiden = settings && radiusKm < settings.maxRadiusKm;
  const ready = Boolean(issue && position && quote?.available && !active);

  const send = async () => {
    if (!ready) return;
    setSending(true);
    try {
      const fd = new FormData();
      Object.entries({ issueType: issue, lat: position.lat, lng: position.lng, radiusKm, landmark, description, vehicleId })
        .forEach(([k, v]) => v !== '' && v != null && fd.append(k, v));
      if (photo) fd.append('photo', photo);
      const created = await api.post('/requests/sos', fd);
      navigate(`/app/requests/${created.request._id}`); // pay the advance by QR on the request page
    } catch (e) {
      toast.error(e.message);
      setSending(false);
    }
  };

  const ctaLabel = !issue ? t('tv.sos.chooseProblem') : !position ? t('sos.locating') : quoting ? t('book.checking') : !quote?.available ? t('tv.sos.noGarage') : t('book.continue').replace('{amount}', money(quote.amount, quote.currency));
  const [vehicleHintPre, vehicleHintPost] = t('tv.sos.addVehicleHint').split('{link}');

  return (
    <div className="map-screen">
      <MapView
        center={position || { lat: 27.7172, lng: 85.324 }}
        zoom={14}
        radiusKm={radiusKm}
        onPick={(p) => setPosition(p)}
        markers={[
          ...(position ? [{ id: 'me', ...position, icon: 'me', popup: t('tv.sos.youAreHere') }] : []),
          ...nearby.map((g) => ({ id: g._id, ...toLatLng(g.location), icon: g.isOnline ? 'garage' : 'garageOff', popup: <><b>{g.name}</b><br />{g.distanceKm} km · ★ {g.rating || t('tv.new')}</> })),
        ]}
      />

      {active && (
        <div className="map-note">
          <div className="banner warn" style={{ maxWidth: 520 }}>
            <span className="msg"><AlertTriangle size={18} className="icon-inline" /><span>{t('sos.active')}: <b>{t(`issue.${active.issueType}`)}</b></span></span>
            <Link className="btn sm primary" to={`/app/requests/${active._id}`}>{active.status === 'awaiting_payment' ? t('tv.sos.completePayment') : t('sos.view')}</Link>
          </div>
        </div>
      )}

      <section className="sheet" aria-label={t('tv.sos.sheetLabel')}>
        <h2>{t('sos.title')}</h2>

        <div className="chip-scroll" role="group" aria-label={t('tv.sos.whatWrong')}>
          {SOS_ISSUES.map(({ key, Icon }) => (
            <button key={key} type="button" className={`pill ${issue === key ? 'on' : ''}`} onClick={() => setIssue(key)} aria-pressed={issue === key}>
              <span className="ico"><Icon size={17} /></span>{t(`issue.${key}`)}
            </button>
          ))}
        </div>

        <div className="loc-row">
          <span className="dot"><MapPin size={16} /></span>
          <div className="txt">
            <b>{landmark || (position ? t('tv.sos.pinned') : t('sos.locating'))}</b>
            <small>{geoError && !position ? t('tv.sos.geoError').replace('{error}', geoError) : position ? t('tv.sos.movePin').replace('{coords}', `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`) : t('tv.sos.tapToSet')}</small>
          </div>
          <button className="btn ghost sm" onClick={locate} aria-label={t('tv.sos.useMyLocation')}><LocateFixed size={16} /></button>
        </div>

        <div aria-live="polite">
          {quoting && !quote ? (
            <div className="fare-row"><small>{t('book.checking')}</small></div>
          ) : !position ? null : quote?.available ? (
            <div className="fare-row">
              <div><small>{t('tv.sos.advance')}</small><span className="fare">{money(quote.amount, quote.currency)}</span></div>
              <small style={{ textAlign: 'right' }}>{t('tv.sos.nearest').replace('{km}', quote.distanceKm)}<br />{t('fs.perKm').replace('{amount}', money(quote.perKmRate, quote.currency))}</small>
            </div>
          ) : (
            <div className="fare-row none">
              <span>{t('tv.sos.noneInRange').replace('{km}', quote?.radiusKm ?? radiusKm)}</span>
              {canWiden && <button className="link-btn" onClick={widen}>{t('tv.sos.searchWider').replace('{km}', settings.maxRadiusKm)}</button>}
            </div>
          )}
        </div>

        <button className={`cta ${ready ? 'pulse' : ''}`} disabled={sending || !ready} onClick={send}>
          <Siren size={20} /> {sending ? t('book.wait') : ctaLabel}
        </button>

        {/* what happens after tapping the button */}
        <ol className="sos-next" aria-label={t('prog.next')}>
          {[['pay', CreditCard], ['offers', Radio], ['way', Navigation]].map(([k, Icon], i) => (
            <li key={k}><span className="ico"><Icon size={14} /></span><span><small>{i + 1}</small> {t(`prog.${k}`)}</span></li>
          ))}
        </ol>

        <div className="row between">
          <button className="link-btn ic" onClick={() => setShowMore(true)}><SlidersHorizontal size={15} /> {t('tv.sos.addDetails')}</button>
          <Link to="/app/offline" className="muted ic" style={{ fontSize: '0.85rem' }}><WifiOff size={14} /> {t('tv.sos.offlineSms')}</Link>
        </div>
      </section>

      {showMore && (
        <Modal title={t('tv.sos.addDetails')} onClose={() => setShowMore(false)}>
          <div className="stack">
            <label className="field">{t('nav.vehicles')}
              <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">{t('tv.sos.notSpecified')}</option>
                {vehiclesRes?.vehicles?.map((v) => <option key={v._id} value={v._id}>{t(`vehicle.${v.type}`)} · {v.plate}</option>)}
              </select>
              {!vehiclesRes?.vehicles?.length && <span className="hint">{vehicleHintPre}<Link to="/app/vehicles">{t('tv.sos.addVehicle')}</Link>{vehicleHintPost}</span>}
            </label>
            <label className="field">{t('sos.landmark')}
              <input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder={t('tv.sos.landmarkPh')} />
            </label>
            <label className="field">{t('sos.details')}
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
            </label>
            <label className="field">{t('sos.photo')}
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
            </label>
            <button className="cta" onClick={() => setShowMore(false)}>{t('tv.sos.done')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
