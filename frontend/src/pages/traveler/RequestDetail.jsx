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
  { key: 'price', label: 'Price' },
  { key: 'eta', label: 'ETA' },
  { key: 'distance', label: 'Distance' },
  { key: 'rating', label: 'Rating' },
];

function ReviewForm({ requestId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/requests/${requestId}/review`, { rating, comment });
      toast.success('Thanks for your feedback!');
      onDone();
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <div className="row nowrap">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} style={{ background: 'none', border: 0, cursor: 'pointer', color: n <= rating ? '#f59e0b' : 'var(--line-2)', fontSize: '2.1rem', padding: 0, minWidth: 44, minHeight: 44 }} aria-label={`${n} stars`}>★</button>
        ))}
      </div>
      <textarea placeholder="How was the service?" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
      <button className="btn primary">Submit review</button>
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
  useSocketEvent('offer:new', (p) => { if (String(p.requestId) === id) { toast(`New offer from ${p.offer.garage?.name}`); loadOffers(); } });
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
  const offerGarages = r.status === 'open' ? offers.filter((o) => o.garage?.location).map((o) => ({ id: `o${o._id}`, ...toLatLng(o.garage.location), icon: 'garage', popup: `${o.garage.name} · ${o.distanceKm} km` })) : [];
  const routeFrom = mechanicPos || (coming ? garagePos : null);

  const accept = async (offerId) => {
    setBusy(true);
    try {
      await api.post(`/requests/${id}/offers/${offerId}/accept`);
      toast.success('Mechanic assigned! Share your arrival OTP when they reach you.');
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
    if (!window.confirm(paid ? 'Cancel this request? The advance you paid is non-refundable once garages have been alerted.' : 'Cancel this request?')) return;
    try { await api.post(`/requests/${id}/cancel`); load(); } catch (e) { toast.error(e.message); }
  };

  const onAdvancePaid = (res) => {
    toast.success(res.notifiedGarages ? `Payment received. ${res.notifiedGarages} garage${res.notifiedGarages > 1 ? 's' : ''} nearby alerted.` : 'Payment received. Your request is live.');
    load();
  };
  const onBillPaid = () => { toast.success('Thank you! Your payment was received.'); load(); };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/app/requests" className="back-link"><ArrowLeft size={15} /> {t('nav.requests')}</Link>
          <h1 className="ic"><TitleIcon size={26} /> {title}</h1>
          <p>{r.landmark || 'Location pinned on map'} · {dateTime(r.createdAt)}{r.scheduledAt && ` · Scheduled ${dateTime(r.scheduledAt)}`}</p>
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
              <h3 className="ic"><CreditCard size={20} /> Pay advance to send your {r.kind === 'sos' ? 'SOS' : 'booking'}</h3>
              <p style={{ margin: 0 }}>Nearby garages are alerted as soon as the advance is paid. It covers the travel fee to the nearest garage ({r.advance?.distanceKm} km × {money(r.advance?.perKmRate ?? 100, currency)}/km{r.advance?.amount === 10 && r.advance?.distanceKm * (r.advance?.perKmRate ?? 100) < 10 ? ', minimum NPR 10' : ''}) and is deducted from your final bill.</p>
              <QrPay purpose="advance" requestId={id} amount={r.advance?.amount} currency={currency} submitLabel={`I have paid ${money(r.advance?.amount, currency)} · send ${r.kind === 'sos' ? 'SOS' : 'booking'}`} onDone={onAdvancePaid} />
              <small className="muted">Not paying? This request expires automatically after 30 minutes.</small>
            </div>
          )}

          {coming && etaMin != null && (
            <div className="eta-card">
              <div className="big">{arrivingNow ? 'Now' : etaMin}{!arrivingNow && <small>min</small>}</div>
              <div className="info">
                <b>{mechanicPos ? <><span className="live-dot" />{g.name} is on the way</> : r.status === 'en_route' ? `${g.name} has left` : `${g.name} is getting ready`}</b>
                <small>{arrivingNow ? 'Arriving any moment' : `Arriving around ${clock(etaAt)}`}{liveKm != null && ` · ${liveKm.toFixed(1)} km away`}{!mechanicPos && ' · live tracking starts when they set off'}</small>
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
              <h3><MapPin size={18} /> {r.status === 'en_route' ? 'Mechanic on the way' : 'Location'}</h3>
              {mechanicPos && center && <span className="badge ok">Live</span>}
            </div>
            <MapView
              center={mechanicPos || center}
              zoom={14}
              fit
              markers={[
                { id: 'me', ...center, icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: 'Your location' },
                ...(garagePos ? [{ id: 'garage', ...garagePos, icon: 'garage', popup: g.name }] : []),
                ...(mechanicPos ? [{ id: 'mech', ...mechanicPos, icon: 'mechanic', popup: `${g?.name || 'Mechanic'} (live)` }] : []),
                ...offerGarages,
              ]}
              lines={routeFrom ? [{ id: 'route', from: routeFrom, to: center, dashed: !mechanicPos }] : []}
            />
            <div className="map-legend">
              <span><i style={{ background: r.kind === 'sos' ? '#dc2626' : '#7c3aed' }} />You</span>
              {(garagePos || offerGarages.length > 0) && <span><i style={{ background: '#ea580c' }} />Garage</span>}
              {mechanicPos && <span><i style={{ background: '#16a34a' }} />Mechanic (live)</span>}
            </div>
          </div>

          {r.status === 'open' && (
            <div className="card">
              <div className="card-title">
                <h3>{t('req.offers')} ({offers.length})</h3>
                <div className="chips">
                  {SORTS.map((s) => <button key={s.key} className={`chip ${sort === s.key ? 'on' : ''}`} onClick={() => setSort(s.key)}>{s.label}</button>)}
                </div>
              </div>
              {advance > 0 && <div className="banner ok mb"><span className="msg">Advance of {money(advance, currency)} paid. Garages nearby have been alerted.</span></div>}
              {offers.length === 0 ? (
                <Empty icon={Radio} title="Alerting verified garages nearby…">
                  <small>Offers appear here live.</small>
                </Empty>
              ) : (
                offers.map((o) => (
                  <div key={o._id} className="offer">
                    <div className="head">
                      <div className="avatar">{(o.garage?.name || '?').charAt(0).toUpperCase()}</div>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ display: 'block' }}>{o.garage?.name}</b>
                        <small><Stars value={o.garage?.rating} count={o.garage?.ratingCount} />{o.garage?.isOnline && <span className="badge ok" style={{ marginLeft: 6 }}>Online</span>}</small>
                      </div>
                      <span className="price-big">{money(o.estimateTotal, currency)}</span>
                    </div>
                    {o.repairMax != null && (
                      <div className="estimate-strip"><span>Repair estimate (parts + labour)</span><b>{money(o.repairMin, currency)} – {Number(o.repairMax).toLocaleString('en-IN')}</b></div>
                    )}
                    <div className="metrics">
                      <div><b>{o.distanceKm} km</b><span>Distance</span></div>
                      <div><b>{o.etaMinutes} min</b><span>ETA</span></div>
                      <div><b>{money(o.baseInspectionRate, '')}</b><span>Inspection</span></div>
                      <div><b>{money(o.travelFee, '')}</b><span>Travel fee</span></div>
                    </div>
                    {o.note && <small>“{o.note}”</small>}
                    <small className="muted">{timeAgo(o.createdAt)} · final parts & labour billed from the garage's price list · <Link to={`/app/garages/${o.garage?._id}`}>Price list & reviews</Link></small>
                    <button className="accept" disabled={busy} onClick={() => accept(o._id)}>Accept offer</button>
                  </div>
                ))
              )}
            </div>
          )}

          {r.invoice?.items?.length > 0 && (
            <div className="card">
              <h3 className="ic"><Receipt size={19} /> Itemized bill</h3>
              <InvoiceView invoice={r.invoice} showPriceCheck />
              {r.status === 'invoiced' && (
                <div className="stack mt">
                  <div className="banner info"><span className="msg"><Banknote size={18} className="icon-inline" /> Pay the balance below by eSewa or Khalti QR, or pay the mechanic in cash and they will confirm it.</span></div>
                  <QrPay purpose="service" requestId={id} amount={balance} currency={currency} onDone={onBillPaid} />
                </div>
              )}
              {r.payment?.status === 'paid' && <div className="banner ok mt"><span className="msg">Paid via {r.payment.method === 'khalti' ? 'Khalti' : r.payment.method === 'esewa' ? 'eSewa' : r.payment.method} · {dateTime(r.payment.paidAt)}</span></div>}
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
              {g.address && <p className="muted" style={{ marginTop: 0 }}><MapPin size={14} className="icon-inline" /> {g.address}{garagePos && ` · ${kmBetween(garagePos, center).toFixed(1)} km from you`}</p>}
              {garagePos && <a className="btn ghost block mb" href={googleMapsUrl(garagePos)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Garage on Google Maps</a>}
              <a className="btn ok block" href={`tel:${g.phone}`}><Phone size={16} /> Call {g.phone}</a>
              <Link className="btn ghost block mt" to={`/app/garages/${g._id}`}>Price list & reviews</Link>
              {r.acceptedOffer?.repairMax != null && <p className="muted" style={{ marginBottom: 0 }}>Agreed repair estimate: <b>{money(r.acceptedOffer.repairMin, currency)}–{Number(r.acceptedOffer.repairMax).toLocaleString('en-IN')}</b></p>}
            </div>
          )}
          {g && !['completed', 'cancelled', 'expired'].includes(r.status) && (
            <div className="card">
              <h3 className="ic"><MessageCircle size={19} /> {t('req.chat')}</h3>
              <Chat requestId={id} initial={r.messages || []} />
            </div>
          )}
          <div className="card">
            <h3>Details</h3>
            <div className="summary">
              {r.vehicle?.plate && <div><span className="muted">Vehicle</span><span>{t(`vehicle.${r.vehicle.type}`)} · {r.vehicle.plate}</span></div>}
              <div><span className="muted">Source</span><span>{r.source === 'sms' ? 'SMS' : 'App'}</span></div>
              {r.advance?.amount > 0 && <div><span className="muted">Advance</span><span>{money(r.advance.amount, currency)} · {{ paid: 'verified', submitted: 'paid · verifying', rejected: 'rejected' }[r.advance.status] || 'unpaid'}</span></div>}
            </div>
            {r.description && <p className="mt">{r.description}</p>}
            {r.photo?.url && <a href={r.photo.url} target="_blank" rel="noreferrer"><img src={r.photo.url} alt="Breakdown" style={{ borderRadius: 10, maxHeight: 200 }} /></a>}
            {r.voiceNote?.url && <audio src={r.voiceNote.url} controls style={{ width: '100%' }} />}
          </div>
          <div className="card">
            <h3>Timeline</h3>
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
