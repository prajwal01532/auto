import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import Chat from '../../components/Chat';
import InvoiceView from '../../components/InvoiceView';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Spinner, Stars, StatusBadge } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useRequestRoom, useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { submitEsewaForm } from '../../lib/esewa';
import { dateTime, money, timeAgo } from '../../lib/format';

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
      <div className="row" style={{ fontSize: '2rem' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} style={{ background: 'none', border: 0, cursor: 'pointer', color: n <= rating ? '#f59e0b' : '#cbd5e1', fontSize: '2rem', padding: 0 }} aria-label={`${n} stars`}>★</button>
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
    if (!window.confirm('Cancel this request?')) return;
    try { await api.post(`/requests/${id}/cancel`); load(); } catch (e) { toast.error(e.message); }
  };

  const payEsewa = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/requests/${id}/pay/esewa`);
      submitEsewaForm(res.esewa);
    } catch (e) {
      toast.error(e.message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/app/requests" className="muted">← {t('nav.requests')}</Link>
          <h1>{r.kind === 'sos' ? '🚨' : '🏠'} {title}</h1>
          <p>{r.landmark || 'Location pinned on map'} · {dateTime(r.createdAt)}{r.scheduledAt && ` · Scheduled ${dateTime(r.scheduledAt)}`}</p>
        </div>
        <div className="row">
          <StatusBadge status={r.status} />
          {['open', 'assigned', 'en_route'].includes(r.status) && <button className="btn danger sm" onClick={cancel}>{t('cancel')}</button>}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {['assigned', 'en_route'].includes(r.status) && r.arrivalOtp && (
            <div className="card">
              <h3>{t('req.otpTitle')}</h3>
              <div className="otp-display">{r.arrivalOtp}</div>
              <p className="muted mt" style={{ marginBottom: 0 }}>{t('req.otpHelp')}</p>
            </div>
          )}

          <div className="card">
            <div className="card-title">
              <h3>🗺️ {r.status === 'en_route' ? 'Mechanic on the way' : 'Location'}</h3>
              {mechanicPos && center && <span className="badge ok">Live</span>}
            </div>
            <MapView
              center={mechanicPos || center}
              zoom={13}
              markers={[
                { id: 'me', ...center, icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: 'Your location' },
                ...(mechanicPos ? [{ id: 'mech', ...mechanicPos, icon: 'mechanic', popup: g?.name || 'Mechanic' }] : []),
                ...(g?.location && !mechanicPos ? [{ id: 'garage', ...toLatLng(g.location), icon: 'garage', popup: g.name }] : []),
              ]}
            />
          </div>

          {r.status === 'open' && (
            <div className="card">
              <div className="card-title">
                <h3>{t('req.offers')} ({offers.length})</h3>
                <div className="chips">
                  {SORTS.map((s) => <button key={s.key} className={`chip ${sort === s.key ? 'on' : ''}`} onClick={() => setSort(s.key)}>{s.label}</button>)}
                </div>
              </div>
              {offers.length === 0 ? (
                <Empty icon="📡" title="Broadcasting to verified garages nearby…">
                  <small>Offers appear here live. You'll get a notification for each one.</small>
                </Empty>
              ) : (
                offers.map((o) => (
                  <div key={o._id} className="offer">
                    <div className="row between">
                      <div>
                        <b>{o.garage?.name}</b> <Stars value={o.garage?.rating} count={o.garage?.ratingCount} />
                        {o.garage?.isOnline && <span className="badge ok" style={{ marginLeft: 6 }}>Online</span>}
                      </div>
                      <b style={{ fontSize: '1.15rem' }}>{money(o.estimateTotal, currency)}</b>
                    </div>
                    <div className="metrics">
                      <div><b>{o.distanceKm} km</b><span>Distance</span></div>
                      <div><b>{o.etaMinutes} min</b><span>ETA</span></div>
                      <div><b>{money(o.baseInspectionRate, '')}</b><span>Inspection</span></div>
                      <div><b>{money(o.travelFee, '')}</b><span>Travel fee</span></div>
                    </div>
                    {o.note && <small>“{o.note}”</small>}
                    <div className="row between">
                      <small className="muted">{timeAgo(o.createdAt)} · parts & labour billed after inspection</small>
                      <button className="btn primary" disabled={busy} onClick={() => accept(o._id)}>{t('req.accept')}</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {r.invoice?.items?.length > 0 && (
            <div className="card">
              <h3>🧾 Itemized bill</h3>
              <InvoiceView invoice={r.invoice} />
              {r.status === 'invoiced' && (
                <div className="stack mt">
                  <button className="btn primary lg" style={{ background: '#60bb46' }} disabled={busy} onClick={payEsewa}>{t('req.payEsewa')} · {money(r.invoice.total, currency)}</button>
                  <div className="banner info">💵 {t('req.payCash')} — the mechanic will confirm receipt (Khalti / Fonepay QR also accepted at the vehicle).</div>
                </div>
              )}
              {r.payment?.status === 'paid' && <div className="banner ok mt">Paid via {r.payment.method} · {dateTime(r.payment.paidAt)}</div>}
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
              <h3>🔧 {g.name}</h3>
              <p><Stars value={g.rating} count={g.ratingCount} /></p>
              <div className="row">
                <a className="btn ok" href={`tel:${g.phone}`}>📞 Call {g.phone}</a>
              </div>
            </div>
          )}
          {g && !['completed', 'cancelled', 'expired'].includes(r.status) && (
            <div className="card">
              <h3>💬 {t('req.chat')}</h3>
              <Chat requestId={id} initial={r.messages || []} />
            </div>
          )}
          <div className="card">
            <h3>Details</h3>
            <p>
              {r.vehicle?.plate && <>🚗 {t(`vehicle.${r.vehicle.type}`)} · {r.vehicle.plate}<br /></>}
              📡 Radius {r.radiusKm} km · {r.source === 'sms' ? 'via SMS' : 'via app'}
            </p>
            {r.description && <p>{r.description}</p>}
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
