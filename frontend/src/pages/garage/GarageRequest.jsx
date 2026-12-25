import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Banknote, Bike, CalendarClock, Car, CheckCircle2, Copy, ExternalLink, MapPin, MessageCircle, Navigation, Phone, Radio, Receipt, Siren, Smartphone, Truck, User, Wallet, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import Chat from '../../components/Chat';
import InvoiceView from '../../components/InvoiceView';
import MapView, { toLatLng } from '../../components/MapView';
import RequestProgress from '../../components/RequestProgress';
import { Spinner, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useRequestRoom, useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { dateOnly, dateTime, directionsUrl, driveMinutes, googleMapsUrl, kmBetween, money } from '../../lib/format';
import { getSocket } from '../../lib/socket';
import { RATE_VEHICLES } from '../../lib/constants';

const jobKey = (r) => r.issueType || r.serviceCategory;
const vehicleClass = (type) => (type === 'bike' ? 'bike' : type ? 'car' : null);
// Put a JSX node where "{name}" appears in a translated template.
const slot = (tpl, name, node) => {
  const mark = `{${name}}`;
  const i = tpl.indexOf(mark);
  return i < 0 ? tpl : <>{tpl.slice(0, i)}{node}{tpl.slice(i + mark.length)}</>;
};

function OfferForm({ request, garage, myOffer, estTravelFee, onDone }) {
  const { t } = useI18n();
  const [eta, setEta] = useState(myOffer?.etaMinutes || 20);
  const [rate, setRate] = useState(myOffer?.baseInspectionRate ?? garage.baseInspectionRate);
  const [note, setNote] = useState(myOffer?.note || '');
  const preset = garage.estimates?.find((e) => e.issueType === jobKey(request));
  const [repairMin, setRepairMin] = useState(myOffer?.repairMin ?? preset?.min ?? '');
  const [repairMax, setRepairMax] = useState(myOffer?.repairMax ?? preset?.max ?? '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (Number(repairMax) < Number(repairMin)) return toast.error(t('ga.offer.errRange'));
    setBusy(true);
    try {
      await api.post(`/requests/${request._id}/offers`, { etaMinutes: Number(eta), baseInspectionRate: Number(rate), repairMin: Number(repairMin), repairMax: Number(repairMax), note });
      toast.success(t('ga.offer.sent'));
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const withdraw = async () => {
    try { await api.delete(`/requests/${request._id}/offers/mine`); onDone(); } catch (e) { toast.error(e.message); }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">{t('ga.offer.etaLabel')}<input type="number" min="1" max="1440" required value={eta} onChange={(e) => setEta(e.target.value)} /></label>
        <label className="field">{t('ga.offer.rateLabel')}<input type="number" min="0" required value={rate} onChange={(e) => setRate(e.target.value)} /></label>
      </div>
      <div className="field">
        <span>{t('ga.offer.repairLabel')} <span className="hint">{t('ga.offer.repairHint')}</span></span>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <input type="number" min="0" required value={repairMin} onChange={(e) => setRepairMin(e.target.value)} placeholder={t('ga.min')} aria-label={t('ga.offer.estMinAria')} />
          <input type="number" min="0" required value={repairMax} onChange={(e) => setRepairMax(e.target.value)} placeholder={t('ga.max')} aria-label={t('ga.offer.estMaxAria')} />
        </div>
        {!preset && <small className="muted">{slot(t('ga.offer.tip'), 'link', <Link to="/garage/prices">{t('nav.prices')}</Link>)}</small>}
      </div>
      <label className="field">{t('ga.offer.note')}<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t('ga.offer.notePh')} /></label>
      <div className="banner info">{t('ga.offer.travelFee')} <b>≈ {money(estTravelFee)}</b>. {t('ga.offer.estTotal')} <b>{money(Number(rate || 0) + estTravelFee)}</b></div>
      <div className="row">
        <button className="btn primary lg" disabled={busy}>{myOffer ? t('ga.offer.update') : t('ga.offer.send')}</button>
        {myOffer?.status === 'pending' && <button type="button" className="btn danger" onClick={withdraw}>{t('ga.offer.withdraw')}</button>}
      </div>
    </form>
  );
}

function InvoiceBuilder({ request, garage, onDone }) {
  const { t } = useI18n();
  const card = garage.rateCard || [];
  const vc = vehicleClass(request.vehicle?.type);
  const usable = card.filter((c) => c.vehicle === 'any' || !vc || c.vehicle === vc);
  const byId = new Map(card.map((c) => [String(c._id), c]));
  const [items, setItems] = useState(() => (request.invoice?.items || []).filter((i) => !['inspection', 'travel'].includes(i.kind))
    .map((i) => ({ rateItemId: i.rateItem && byId.has(String(i.rateItem)) ? String(i.rateItem) : undefined, description: i.description, kind: i.kind, qty: i.qty, unitPrice: i.unitPrice })));
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (i, k, v) => setItems(items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const addListed = (id) => {
    const c = byId.get(id);
    if (c) setItems([...items, { rateItemId: id, description: c.brand ? `${c.name} (${c.brand})` : c.name, kind: c.kind, qty: 1, unitPrice: c.priceMin }]);
    setPick('');
  };
  const addCustom = (kind) => setItems([...items, { description: '', kind, qty: 1, unitPrice: 0 }]);
  const total = items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.unitPrice || 0), 0);
  const est = { min: request.acceptedOffer?.repairMin, max: request.acceptedOffer?.repairMax };
  const custom = items.filter((i) => !i.rateItemId).length;
  const submit = async () => {
    for (const i of items) {
      const c = i.rateItemId && byId.get(i.rateItemId);
      if (c && (Number(i.unitPrice) < c.priceMin || Number(i.unitPrice) > c.priceMax)) return toast.error(t('ga.inv.priceRange').replace('{item}', i.description).replace('{min}', c.priceMin).replace('{max}', c.priceMax));
    }
    setBusy(true);
    try {
      await api.post(`/requests/${request._id}/invoice`, { items: items.filter((i) => i.rateItemId || i.description).map((i) => ({ ...(i.rateItemId ? { rateItemId: i.rateItemId } : { description: i.description }), kind: i.kind, qty: Number(i.qty), unitPrice: Number(i.unitPrice) })) });
      toast.success(t('ga.inv.sent'));
      onDone();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <small className="muted">{t('ga.inv.help')}</small>
      {usable.length > 0 ? (
        <select value={pick} onChange={(e) => addListed(e.target.value)} aria-label={t('ga.inv.addFromList')}>
          <option value="">{t('ga.inv.addFromListOpt')}</option>
          {['part', 'labor'].map((k) => (
            <optgroup key={k} label={k === 'part' ? t('ga.inv.parts') : t('ga.inv.repairLabour')}>
              {usable.filter((c) => c.kind === k).map((c) => <option key={c._id} value={c._id}>{c.name}{c.brand && ` · ${c.brand}`} — {c.priceMin === c.priceMax ? c.priceMin : `${c.priceMin}–${c.priceMax}`}</option>)}
            </optgroup>
          ))}
        </select>
      ) : <div className="banner warn">{t('ga.inv.noList')} <Link to="/garage/prices">{t('ga.inv.addPrices')}</Link></div>}
      {items.map((it, i) => {
        const c = it.rateItemId && byId.get(it.rateItemId);
        return (
          <div key={i} className={`card flat stack bill-line ${c ? 'listed' : 'custom'}`} style={{ padding: '0.75rem', gap: '0.5rem' }}>
            <div className="row nowrap">
              {c ? (
                <div style={{ flex: 1, minWidth: 0 }}><b>{it.description}</b><br /><small className="muted">{c.kind === 'part' ? t('ga.part') : t('ga.labour')} · {t('ga.inv.listed').replace('{range}', c.priceMin === c.priceMax ? money(c.priceMin) : `${money(c.priceMin)}–${c.priceMax}`)}{c.vehicle !== 'any' && RATE_VEHICLES.some(([k]) => k === c.vehicle) && ` · ${t(`ga.rv.${c.vehicle}`)}`}</small></div>
              ) : (
                <>
                  <select value={it.kind} onChange={(e) => update(i, 'kind', e.target.value)} style={{ flex: '0 0 100px' }} aria-label={t('ga.inv.itemType')}>
                    <option value="part">{t('ga.part')}</option><option value="labor">{t('ga.labour')}</option><option value="other">{t('ga.other')}</option>
                  </select>
                  <input style={{ flex: '1 1 0', minWidth: 0 }} placeholder={t('ga.inv.descPh')} value={it.description} onChange={(e) => update(i, 'description', e.target.value)} aria-label={t('ga.inv.desc')} />
                </>
              )}
              <button type="button" className="btn ghost sm" aria-label={t('ga.inv.remove')} onClick={() => setItems(items.filter((_, idx) => idx !== i))}><X size={16} /></button>
            </div>
            {!c && <small className="text-warn">{t('ga.inv.notListed')}</small>}
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
              <label className="field"><span className="hint">{t('ga.inv.qty')}</span><input type="number" min="0.01" step="0.01" value={it.qty} onChange={(e) => update(i, 'qty', e.target.value)} aria-label={t('ga.inv.qtyAria')} /></label>
              <label className="field"><span className="hint">{t('ga.inv.unitPrice')}</span><input type="number" min={c ? c.priceMin : 0} max={c ? c.priceMax : undefined} value={it.unitPrice} onChange={(e) => update(i, 'unitPrice', e.target.value)} aria-label={t('ga.inv.unitPriceAria')} readOnly={c && c.priceMin === c.priceMax} /></label>
            </div>
          </div>
        );
      })}
      <div className="row">
        <button type="button" className="btn ghost sm" onClick={() => addCustom('part')}>{t('ga.inv.otherPart')}</button>
        <button type="button" className="btn ghost sm" onClick={() => addCustom('labor')}>{t('ga.inv.otherLabour')}</button>
      </div>
      {est.max != null && <div className={`banner ${total > est.max ? 'warn' : 'ok'}`}>{t('ga.inv.estWas').replace('{range}', `${money(est.min)}–${Number(est.max).toLocaleString('en-IN')}`)} {total > est.max ? `${t(custom > 1 ? 'ga.inv.overMany' : custom ? 'ga.inv.overOne' : 'ga.inv.over').replace('{amount}', money(total - est.max)).replace('{n}', custom)} ${t('ga.inv.explain')}` : t('ga.inv.within')}</div>}
      <div className="row between">
        <span>{t('ga.partsLabour')}: <b>{money(total)}</b></span>
        <button type="button" className="btn primary lg" disabled={busy} onClick={submit}>{request.status === 'invoiced' ? t('ga.inv.update') : t('ga.inv.generate')}</button>
      </div>
    </div>
  );
}

export default function GarageRequest() {
  const { id } = useParams();
  const { garage } = useAuth();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [otp, setOtp] = useState('');
  const [sharing, setSharing] = useState(false);
  const [myPos, setMyPos] = useState(null);
  const watchRef = useRef(null);
  // Latest t for the GPS callback, so a language change does not restart the location watch.
  const tRef = useRef(t);
  useEffect(() => { tRef.current = t; }, [t]);

  const load = useCallback(async () => {
    try {
      const view = await api.get(`/requests/${id}/garage-view`);
      let full = null;
      if (view.request.garage && String(view.request.garage) === String(garage?._id)) full = (await api.get(`/requests/${id}`)).request;
      setData({ ...view, full });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [id, garage?._id]);

  useEffect(() => { load(); }, [load]);
  useRequestRoom(data?.full ? id : null);
  useSocketEvent('request:update', (p) => { if (String(p.requestId) === id) load(); });

  // Share live GPS with the traveler while assigned / en route.
  useEffect(() => {
    if (!sharing || !navigator.geolocation) return undefined;
    watchRef.current = navigator.geolocation.watchPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        setMyPos(pos);
        getSocket()?.emit('location:update', { requestId: id, ...pos });
      },
      () => toast.error(tRef.current('ga.req.gpsError'), { id: 'gps-error' }),
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchRef.current);
  }, [sharing, id]);

  const status = data?.full?.status;
  useEffect(() => { if (status && !['assigned', 'en_route', 'in_progress'].includes(status)) setSharing(false); }, [status]);
  // Keep the traveler's live map running if the mechanic reloads the page mid-trip.
  useEffect(() => { if (status === 'en_route') setSharing(true); }, [status]);

  if (error) return <div className="card"><p>{error}</p><Link to="/garage" className="back-link"><ArrowLeft size={16} /> {t('nav.dashboard')}</Link></div>;
  if (!data) return <Spinner />;
  const r = data.full || data.request;
  const isMine = Boolean(data.full);
  const loc = toLatLng(r.location);
  const title = r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`);
  const navUrl = directionsUrl(loc);
  const garagePos = toLatLng(garage.location);
  const from = myPos || garagePos;
  const kmLeft = kmBetween(from, loc);
  const traveler = data.traveler;
  const VehicleIcon = r.vehicle?.type === 'bike' ? Bike : Car;
  const copyCoords = () => navigator.clipboard?.writeText(`${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}`).then(() => toast.success(t('ga.req.copied')));

  const act = async (path, body, msg) => {
    try { await api.post(`/requests/${id}/${path}`, body); if (msg) toast.success(msg); load(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/garage" className="back-link"><ArrowLeft size={16} /> {t('nav.dashboard')}</Link>
          <h1 className="ic">{r.kind === 'sos' ? <Siren size={26} color="var(--sos)" /> : <CalendarClock size={26} color="var(--brand-dark)" />} {title}</h1>
          <p>{t('ga.req.away').replace('{km}', data.distanceKm)} · {dateTime(r.createdAt)}{r.scheduledAt && ` · ${t('ga.req.scheduled').replace('{date}', dateTime(r.scheduledAt))}`}</p>
        </div>
        <StatusBadge status={r.status} />
      </div>

      {(isMine || r.status === 'open') && <RequestProgress request={r} role="garage" />}

      <div className="split">
        <div className="stack">
          <div className="card stack">
            <div className="card-title">
              <h3><MapPin size={18} />{t('ga.req.exactLoc')}</h3>
              {sharing && myPos && <span className="badge ok">{t('ga.req.live')}</span>}
            </div>
            <MapView center={loc} zoom={14} fit
              markers={[
                { id: 'r', ...loc, icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: r.landmark || t('ga.req.traveler') },
                { id: 'g', ...garagePos, icon: 'garage', popup: garage.name },
                ...(myPos ? [{ id: 'me', ...myPos, icon: 'mechanic', popup: t('ga.req.you') }] : []),
              ]}
              lines={[{ id: 'route', from, to: loc, dashed: !myPos }]}
            />
            <div className="map-legend">
              <span><i style={{ background: '#dc2626' }} />{t('ga.req.traveler')}</span>
              <span><i style={{ background: '#ea580c' }} />{t('ga.req.yourGarage')}</span>
              {myPos && <span><i style={{ background: '#16a34a' }} />{t('ga.req.youLive')}</span>}
            </div>
            <div className="kv" style={{ marginTop: 0 }}>
              <div><b>{kmLeft != null ? kmLeft.toFixed(1) : data.distanceKm} km</b><span>{myPos ? t('ga.req.fromYou') : t('ga.req.fromGarage')}</span></div>
              <div><b>{t('ga.req.driveMin').replace('{n}', driveMinutes(kmLeft ?? data.distanceKm))}</b><span>{t('ga.req.driveTime')}</span></div>
            </div>
            {r.landmark && <p style={{ margin: 0 }}><b>{t('ga.req.landmark')}</b> {r.landmark}</p>}
            <div className="row between">
              <span className="coords">{loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}</span>
              <button type="button" className="btn ghost sm" onClick={copyCoords}><Copy size={14} />{t('ga.req.copy')}</button>
            </div>
            <div className="btn-row">
              <a className="btn primary" href={navUrl} target="_blank" rel="noreferrer"><Navigation size={16} />{t('ga.req.navigate')}</a>
              <a className="btn ghost" href={googleMapsUrl(loc)} target="_blank" rel="noreferrer"><ExternalLink size={16} />{t('ga.req.openMap')}</a>
            </div>
          </div>

          {r.status === 'open' && !isMine && (
            <div className="card">
              <h3>{t('ga.offer.title')}</h3>
              <OfferForm request={r} garage={garage} myOffer={data.myOffer} estTravelFee={data.estTravelFee} onDone={load} />
              {data.myOffer && <p className="mt muted">{t('ga.offer.yours')} <StatusBadge status={data.myOffer.status} /> · {money(data.myOffer.estimateTotal)} · {t('ga.offer.eta').replace('{n}', data.myOffer.etaMinutes)}</p>}
            </div>
          )}

          {isMine && ['assigned', 'en_route'].includes(r.status) && (
            <div className="card stack">
              <h3>{t('ga.req.onTheWay')}</h3>
              <div className="row">
                {r.status === 'assigned' && <button className="btn primary" onClick={() => { act('depart', null, t('ga.req.departed')); setSharing(true); }}><Truck size={18} />{t('ga.req.startTrip')}</button>}
                <button className={`btn ${sharing ? 'ok' : 'ghost'}`} onClick={() => setSharing(!sharing)}><Radio size={18} />{sharing ? t('ga.req.sharing') : t('ga.req.share')}</button>
              </div>
              <form className="row" onSubmit={(e) => { e.preventDefault(); act('arrive', { otp }, t('ga.req.arrived')); }}>
                <input className="otp-input" style={{ maxWidth: 200, flex: '1 1 140px' }} inputMode="numeric" maxLength={4} placeholder="OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                <button className="btn ok lg" style={{ flex: '1 1 200px' }} disabled={otp.length !== 4}>{t('ga.req.verifyOtp')}</button>
              </form>
              <small className="muted">{t('ga.req.otpHint')}</small>
            </div>
          )}

          {isMine && ['in_progress', 'invoiced'].includes(r.status) && (
            <div className="card">
              <h3 className="ic"><Receipt size={18} />{t('ga.req.invoice')}</h3>
              {r.invoice?.items?.length > 0 && <div className="mb"><InvoiceView invoice={r.invoice} showCommission /></div>}
              <InvoiceBuilder request={r} garage={garage} onDone={load} />
            </div>
          )}

          {isMine && r.status === 'invoiced' && (
            <div className="card stack">
              <h3 className="ic"><Wallet size={18} />{t('ga.req.collect')}</h3>
              <div className="banner warn"><span className="msg"><Banknote size={18} className="icon-inline" /><span>{slot(t('ga.req.owes').replace('{advance}', r.invoice?.advancePaid > 0 ? ` ${t('ga.req.owesAdvance').replace('{total}', money(r.invoice.total)).replace('{advance}', money(r.invoice.advancePaid))}` : ''), 'amount', <b>{money(r.invoice?.balanceDue ?? r.invoice?.total ?? 0)}</b>)}</span></span></div>
              <p className="muted">{t('ga.req.payInfo')}</p>
              <div className="row">
                <button className="btn ok" onClick={() => window.confirm(t('ga.req.confirmCash')) && act('confirm-payment', { method: 'cash' }, t('ga.req.jobCompleted'))}><Banknote size={18} />{t('ga.req.cashReceived')}</button>
              </div>
            </div>
          )}

          {isMine && r.status === 'completed' && (
            <div className="card">
              <h3 className="ic"><CheckCircle2 size={18} color="var(--ok)" />{t('ga.req.jobCompleted')}</h3>
              <InvoiceView invoice={r.invoice} showCommission />
              <p className="mt">{t('ga.req.paidVia')} <b>{{ esewa: 'eSewa QR', khalti: 'Khalti QR', cash: t('ga.req.cash') }[r.payment?.method] || r.payment?.method}</b>{r.review?.rating && <> · {t('ga.req.rated')} <span style={{ color: '#f59e0b' }}>{'★'.repeat(r.review.rating)}</span> {r.review.comment}</>}</p>
            </div>
          )}
        </div>

        <div className="stack">
          {traveler && (
            <div className="card">
              <h3 className="ic"><User size={18} />{t('ga.req.traveler')}</h3>
              <div className="person">
                <div className="avatar">{traveler.name.charAt(0).toUpperCase()}</div>
                <div className="who">
                  <b>{traveler.name}</b>
                  <small>{t('ga.req.memberSince').replace('{date}', dateOnly(traveler.memberSince))}</small>
                </div>
              </div>
              <div className="kv">
                <div><b>{traveler.requests}</b><span>{t('ga.req.requests')}</span></div>
                <div><b>{traveler.completed}</b><span>{t('ga.req.completed')}</span></div>
                <div><b>{traveler.cancelled}</b><span>{t('ga.req.cancelled')}</span></div>
                <div><b>{traveler.reviewsGiven}</b><span>{t('ga.req.reviewsGiven')}</span></div>
              </div>
              {traveler.phone ? (
                <a className="btn ok block mt" href={`tel:${traveler.phone}`}><Phone size={18} />{t('ga.req.call').replace('{phone}', traveler.phone)}</a>
              ) : (
                <small className="muted" style={{ display: 'block', marginTop: '0.75rem' }}>{t('ga.req.phoneLater')}</small>
              )}
            </div>
          )}
          <div className="card">
            <h3 className="ic"><VehicleIcon size={18} />{t('ga.req.vehicle')}</h3>
            {r.vehicle?.type || r.vehicle?.plate ? (
              <div className="kv" style={{ marginTop: '0.25rem' }}>
                <div><b>{r.vehicle.type ? t(`vehicle.${r.vehicle.type}`) : '—'}</b><span>{t('ga.req.type')}</span></div>
                <div><b>{r.vehicle.plate ? <span className="plate">{r.vehicle.plate}</span> : '—'}</b><span>{t('ga.req.plate')}</span></div>
                <div><b>{r.vehicle.make || '—'}</b><span>{t('ga.req.make')}</span></div>
                <div><b>{r.vehicle.model || '—'}</b><span>{t('ga.req.model')}</span></div>
              </div>
            ) : <p className="muted" style={{ margin: 0 }}>{t('ga.req.noVehicle')}</p>}
          </div>
          <div className="card">
            <h3>{t('ga.req.problem')}</h3>
            {['paid', 'submitted'].includes(r.advance?.status) && (
              <div className="banner ok mb"><span className="msg"><Smartphone size={18} className="icon-inline" /><span>{t('ga.req.advancePaid').replace('{amount}', money(r.advance.amount))}</span></span></div>
            )}
            <p style={{ marginTop: 0 }}><b>{title}</b><br /><small className="muted">{r.radiusKm != null && <>{t('ga.req.radius').replace('{km}', r.radiusKm)} · </>}{r.source === 'sms' ? t('ga.req.viaSms') : t('ga.req.viaApp')}</small></p>
            {r.description && <p>{r.description}</p>}
            {r.photo?.url && <img src={r.photo.url} alt={t('ga.req.photoAlt')} style={{ borderRadius: 10, maxHeight: 220, maxWidth: '100%' }} />}
            {r.voiceNote?.url && <audio src={r.voiceNote.url} controls style={{ width: '100%' }} />}
          </div>
          {isMine && !['completed', 'cancelled'].includes(r.status) && (
            <div className="card"><h3 className="ic"><MessageCircle size={18} />{t('req.chat')}</h3><Chat requestId={id} initial={r.messages || []} /></div>
          )}
        </div>
      </div>
    </>
  );
}
