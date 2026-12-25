import { ArrowLeft, Banknote, CalendarClock, CreditCard, ExternalLink, MapPin, MessageCircle, Phone, Radio, Receipt, Siren, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import Chat from '../../components/Chat';
import InvoiceView from '../../components/InvoiceView';
import MapView, { toLatLng } from '../../components/MapView';
import QrPay from '../../components/QrPay';
import RequestProgress from '../../components/RequestProgress';
import { Empty, Spinner, Stars, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useRequestRoom, useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { clock, dateTime, driveMinutes, googleMapsUrl, kmBetween, money, timeAgo } from '../../lib/format';

const SORTS = [
  { key: 'price', label: 'tv.detail.sortPrice' },
  { key: 'eta', label: 'tv.eta' },
  { key: 'distance', label: 'tv.distance' },
  { key: 'rating', label: 'tv.detail.sortRating' },
];

function ReviewForm({ requestId, onDone }) {
  const { t } = useI18n();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/requests/${requestId}/review`, { rating, comment });
      toast.success(t('tv.detail.reviewThanks'));
      onDone();
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <div className="row nowrap">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} style={{ background: 'none', border: 0, cursor: 'pointer', color: n <= rating ? '#f59e0b' : 'var(--line-2)', fontSize: '2.1rem', padding: 0, minWidth: 44, minHeight: 44 }} aria-label={t('tv.detail.stars').replace('{n}', n)}>★</button>
        ))}
      </div>
      <textarea placeholder={t('tv.detail.reviewPh')} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
      <button className="btn primary">{t('tv.detail.reviewSubmit')}</button>
    </form>
  );
}

export default function RequestDetail() {
  const { id } = useParams();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [offers, setOffers] = useState([]);
  const [sort, setSort] = useState('price');
  const [mechanicPos, setMechanicPos] = useState(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(iv); }, []);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/requests/${id}`);
      setData(res);
      const live = res.request.garageLiveLocation;
      if (live?.lat) setMechanicPos({ lat: live.lat, lng: live.lng });
    } catch (e) {
      toast.error(e.message);
    }
  }, [id]);

  const loadOffers = useCallback(async () => {
    const res = await api.get(`/requests/${id}/offers?sort=${sort}`).catch(() => null);
    if (res) setOffers(res.offers);
  }, [id, sort]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadOffers(); }, [loadOffers]);
  useRequestRoom(id);
  useSocketEvent('offer:new', (p) => { if (String(p.requestId) === id) { toast(t('tv.detail.newOffer').replace('{name}', p.offer.garage?.name)); loadOffers(); } });
  useSocketEvent('offer:withdrawn', (p) => { if (String(p.requestId) === id) loadOffers(); });
  useSocketEvent('request:update', (p) => { if (String(p.requestId) === id) load(); });
  useSocketEvent('location:update', (p) => { if (String(p.requestId) === id) setMechanicPos({ lat: p.lat, lng: p.lng }); });

  if (!data) return <Spinner />;
  const r = data.request;
  const g = r.garage;
  const center = toLatLng(r.location);
  const title = r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`);
  const currency = r.invoice?.currency || 'NPR';
  const advance = ['paid', 'submitted'].includes(r.advance?.status) ? r.advance.amount : 0;
  const balance = r.invoice?.balanceDue ?? r.invoice?.total;
  const TitleIcon = r.kind === 'sos' ? Siren : CalendarClock;
  const garagePos = g?.location ? toLatLng(g.location) : null;
  const coming = ['assigned', 'en_route'].includes(r.status) && g;
  // Live ETA from the mechanic's GPS; before they share it, use the ETA they promised in their offer.
  const liveKm = mechanicPos ? kmBetween(mechanicPos, center) : null;
  const promisedAt = r.assignedAt && r.acceptedOffer?.etaMinutes ? new Date(r.assignedAt).getTime() + r.acceptedOffer.etaMinutes * 60000 : null;
  const etaMin = liveKm != null ? driveMinutes(liveKm) : promisedAt ? Math.max(0, Math.round((promisedAt - now) / 60000)) : null;
  const etaAt = etaMin != null ? now + etaMin * 60000 : null;
  const arrivingNow = liveKm != null ? liveKm < 0.1 : etaMin === 0;
  const offerGarages = r.status === 'open' ? offers.filter((o) => o.garage?.location).map((o) => ({ id: `o${o._id}`, ...toLatLng(o.garage.location), icon: 'garage', popup: `${o.garage.name} · ${t('tv.kmAway').replace('{km}', o.distanceKm)}` })) : [];
  const routeFrom = mechanicPos || (coming ? garagePos : null);

  const accept = async (offerId) => {
    setBusy(true);
    try {
      await api.post(`/requests/${id}/offers/${offerId}/accept`);
      toast.success(t('tv.detail.assigned'));
      await load();
      await loadOffers();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const paid = ['paid', 'submitted'].includes(r.advance?.status);
    if (!window.confirm(paid ? t('tv.detail.cancelAskPaid') : t('tv.detail.cancelAsk'))) return;
    try { await api.post(`/requests/${id}/cancel`); load(); } catch (e) { toast.error(e.message); }
  };

  const onAdvancePaid = (res) => {
    toast.success(res.notifiedGarages
      ? (res.notifiedGarages > 1 ? t('tv.detail.paidAlertedMany').replace('{n}', res.notifiedGarages) : t('tv.detail.paidAlertedOne'))
      : t('tv.detail.paidLive'));
    load();
  };
  const onBillPaid = () => { toast.success(t('tv.detail.billPaid')); load(); };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/app/requests" className="back-link"><ArrowLeft size={15} /> {t('nav.requests')}</Link>
          <h1 className="ic"><TitleIcon size={26} /> {title}</h1>
          <p>{r.landmark || t('tv.detail.pinned')} · {dateTime(r.createdAt)}{r.scheduledAt && ` · ${t('tv.detail.scheduled').replace('{date}', dateTime(r.scheduledAt))}`}</p>
        </div>
        <div className="row">
          <StatusBadge status={r.status} />
          {['awaiting_payment', 'open', 'assigned', 'en_route'].includes(r.status) && <button className="btn danger sm" onClick={cancel}>{t('cancel')}</button>}
        </div>
      </div>

      <RequestProgress request={r} role="traveler" />

      <div className="split">
        <div className="stack">
          {r.status === 'awaiting_payment' && (
            <div className="card tint stack">
              <h3 className="ic"><CreditCard size={20} /> {t(r.kind === 'sos' ? 'tv.detail.payTitleSos' : 'tv.detail.payTitleBooking')}</h3>
              <p style={{ margin: 0 }}>{t('tv.detail.payText').replace('{km}', r.advance?.distanceKm).replace('{rate}', money(r.advance?.perKmRate ?? 100, currency)).replace('{min}', r.advance?.amount === 10 && r.advance?.distanceKm * (r.advance?.perKmRate ?? 100) < 10 ? t('tv.detail.payMin') : '')}</p>
              <QrPay purpose="advance" requestId={id} amount={r.advance?.amount} currency={currency} submitLabel={t(r.kind === 'sos' ? 'tv.detail.paySubmitSos' : 'tv.detail.paySubmitBooking').replace('{amount}', money(r.advance?.amount, currency))} onDone={onAdvancePaid} />
              <small className="muted">{t('tv.detail.payExpires')}</small>
            </div>
          )}

          {coming && etaMin != null && (
            <div className="eta-card">
              <div className="big">{arrivingNow ? t('tv.detail.now') : etaMin}{!arrivingNow && <small>{t('fs.min')}</small>}</div>
              <div className="info">
                <b>{mechanicPos ? <><span className="live-dot" />{t('tv.detail.onWay').replace('{name}', g.name)}</> : t(r.status === 'en_route' ? 'tv.detail.hasLeft' : 'tv.detail.gettingReady').replace('{name}', g.name)}</b>
                <small>{arrivingNow ? t('tv.detail.arrivingSoon') : t('tv.detail.arriving').replace('{time}', clock(etaAt))}{liveKm != null && ` · ${t('tv.kmAway').replace('{km}', liveKm.toFixed(1))}`}{!mechanicPos && ` · ${t('tv.detail.trackingLater')}`}</small>
              </div>
            </div>
          )}

          {['assigned', 'en_route'].includes(r.status) && r.arrivalOtp && (
            <div className="card">
              <h3>{t('req.otpTitle')}</h3>
              <div className="otp-display">{r.arrivalOtp}</div>
              <p className="muted mt" style={{ marginBottom: 0 }}>{t('req.otpHelp')}</p>
            </div>
          )}

          <div className="card">
            <div className="card-title">
              <h3><MapPin size={18} /> {r.status === 'en_route' ? t('tv.detail.mechOnWay') : t('tv.detail.location')}</h3>
              {mechanicPos && center && <span className="badge ok">{t('tv.detail.live')}</span>}
            </div>
            <MapView
              center={mechanicPos || center}
              zoom={14}
              fit
              markers={[
                { id: 'me', ...center, icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: t('sos.location') },
                ...(garagePos ? [{ id: 'garage', ...garagePos, icon: 'garage', popup: g.name }] : []),
                ...(mechanicPos ? [{ id: 'mech', ...mechanicPos, icon: 'mechanic', popup: t('tv.detail.nameLive').replace('{name}', g?.name || t('tv.detail.mechanic')) }] : []),
                ...offerGarages,
              ]}
              lines={routeFrom ? [{ id: 'route', from: routeFrom, to: center, dashed: !mechanicPos }] : []}
            />
            <div className="map-legend">
              <span><i style={{ background: r.kind === 'sos' ? '#dc2626' : '#7c3aed' }} />{t('tv.you')}</span>
              {(garagePos || offerGarages.length > 0) && <span><i style={{ background: '#ea580c' }} />{t('tv.detail.garage')}</span>}
              {mechanicPos && <span><i style={{ background: '#16a34a' }} />{t('tv.detail.mechanicLive')}</span>}
            </div>
          </div>

          {r.status === 'open' && (
            <div className="card">
              <div className="card-title">
                <h3>{t('req.offers')} ({offers.length})</h3>
                <div className="chips">
                  {SORTS.map((s) => <button key={s.key} className={`chip ${sort === s.key ? 'on' : ''}`} onClick={() => setSort(s.key)}>{t(s.label)}</button>)}
                </div>
              </div>
              {advance > 0 && <div className="banner ok mb"><span className="msg">{t('tv.detail.advancePaid').replace('{amount}', money(advance, currency))}</span></div>}
              {offers.length === 0 ? (
                <Empty icon={Radio} title={t('tv.detail.alerting')}>
                  <small>{t('tv.detail.offersLive')}</small>
                </Empty>
              ) : (
                offers.map((o) => (
                  <div key={o._id} className="offer">
                    <div className="head">
                      <div className="avatar">{(o.garage?.name || '?').charAt(0).toUpperCase()}</div>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ display: 'block' }}>{o.garage?.name}</b>
                        <small><Stars value={o.garage?.rating} count={o.garage?.ratingCount} />{o.garage?.isOnline && <span className="badge ok" style={{ marginLeft: 6 }}>{t('tv.online')}</span>}</small>
                      </div>
                      <span className="price-big">{money(o.estimateTotal, currency)}</span>
                    </div>
                    {o.repairMax != null && (
                      <div className="estimate-strip"><span>{t('tv.detail.repairEstimate')}</span><b>{money(o.repairMin, currency)} – {Number(o.repairMax).toLocaleString('en-IN')}</b></div>
                    )}
                    <div className="metrics">
                      <div><b>{o.distanceKm} km</b><span>{t('tv.distance')}</span></div>
                      <div><b>{o.etaMinutes} {t('fs.min')}</b><span>{t('tv.eta')}</span></div>
                      <div><b>{money(o.baseInspectionRate, '')}</b><span>{t('tv.detail.inspection')}</span></div>
                      <div><b>{money(o.travelFee, '')}</b><span>{t('tv.travelFee')}</span></div>
                    </div>
                    {o.note && <small>“{o.note}”</small>}
                    <small className="muted">{timeAgo(o.createdAt)} · {t('tv.detail.billedFromList')} · <Link to={`/app/garages/${o.garage?._id}`}>{t('tv.priceReviews')}</Link></small>
                    <button className="accept" disabled={busy} onClick={() => accept(o._id)}>{t('tv.detail.acceptOffer')}</button>
                  </div>
                ))
              )}
            </div>
          )}

          {r.invoice?.items?.length > 0 && (
            <div className="card">
              <h3 className="ic"><Receipt size={19} /> {t('tv.detail.bill')}</h3>
              <InvoiceView invoice={r.invoice} showPriceCheck />
              {r.status === 'invoiced' && (
                <div className="stack mt">
                  <div className="banner info"><span className="msg"><Banknote size={18} className="icon-inline" /> {t('tv.detail.payBalance')}</span></div>
                  <QrPay purpose="service" requestId={id} amount={balance} currency={currency} onDone={onBillPaid} />
                </div>
              )}
              {r.payment?.status === 'paid' && <div className="banner ok mt"><span className="msg">{t('tv.detail.paidVia').replace('{method}', r.payment.method === 'khalti' ? 'Khalti' : r.payment.method === 'esewa' ? 'eSewa' : r.payment.method)} · {dateTime(r.payment.paidAt)}</span></div>}
            </div>
          )}

          {r.status === 'completed' && (
            <div className="card">
              <h3>{t('req.review')}</h3>
              {r.review?.rating ? (
                <p><span style={{ color: '#f59e0b', fontSize: '1.4rem' }}>{'★'.repeat(r.review.rating)}</span><br />{r.review.comment}</p>
              ) : (
                <ReviewForm requestId={id} onDone={load} />
              )}
            </div>
          )}
        </div>

        <div className="stack">
          {g && (
            <div className="card">
              <h3 className="ic"><Wrench size={19} /> {g.name}</h3>
              <p style={{ marginBottom: '0.5rem' }}><Stars value={g.rating} count={g.ratingCount} /></p>
              {g.address && <p className="muted" style={{ marginTop: 0 }}><MapPin size={14} className="icon-inline" /> {g.address}{garagePos && ` · ${t('tv.detail.kmFromYou').replace('{km}', kmBetween(garagePos, center).toFixed(1))}`}</p>}
              {garagePos && <a className="btn ghost block mb" href={googleMapsUrl(garagePos)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {t('tv.detail.garageMaps')}</a>}
              <a className="btn ok block" href={`tel:${g.phone}`}><Phone size={16} /> {t('tv.detail.callPhone').replace('{phone}', g.phone)}</a>
              <Link className="btn ghost block mt" to={`/app/garages/${g._id}`}>{t('tv.priceReviews')}</Link>
              {r.acceptedOffer?.repairMax != null && <p className="muted" style={{ marginBottom: 0 }}>{t('tv.detail.agreedEstimate')} <b>{money(r.acceptedOffer.repairMin, currency)}–{Number(r.acceptedOffer.repairMax).toLocaleString('en-IN')}</b></p>}
            </div>
          )}
          {g && !['completed', 'cancelled', 'expired'].includes(r.status) && (
            <div className="card">
              <h3 className="ic"><MessageCircle size={19} /> {t('req.chat')}</h3>
              <Chat requestId={id} initial={r.messages || []} />
            </div>
          )}
          <div className="card">
            <h3>{t('tv.detail.details')}</h3>
            <div className="summary">
              {r.vehicle?.plate && <div><span className="muted">{t('tv.detail.vehicle')}</span><span>{t(`vehicle.${r.vehicle.type}`)} · {r.vehicle.plate}</span></div>}
              <div><span className="muted">{t('tv.detail.source')}</span><span>{r.source === 'sms' ? 'SMS' : t('tv.detail.sourceApp')}</span></div>
              {r.advance?.amount > 0 && <div><span className="muted">{t('tv.detail.advance')}</span><span>{money(r.advance.amount, currency)} · {t(['paid', 'submitted', 'rejected'].includes(r.advance.status) ? `tv.detail.adv.${r.advance.status}` : 'tv.detail.adv.unpaid')}</span></div>}
            </div>
            {r.description && <p className="mt">{r.description}</p>}
            {r.photo?.url && <a href={r.photo.url} target="_blank" rel="noreferrer"><img src={r.photo.url} alt={t('tv.detail.photoAlt')} style={{ borderRadius: 10, maxHeight: 200 }} /></a>}
            {r.voiceNote?.url && <audio src={r.voiceNote.url} controls style={{ width: '100%' }} />}
          </div>
          <div className="card">
            <h3>{t('tv.detail.timeline')}</h3>
            <ul className="timeline">
              {r.timeline.map((e, i) => (
                <li key={i}><b>{t(`status.${e.status}`)}</b> <small className="muted">· {dateTime(e.at)}</small>{e.note && <div className="muted">{e.note}</div>}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
