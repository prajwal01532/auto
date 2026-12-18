import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import Chat from '../../components/Chat';
import InvoiceView from '../../components/InvoiceView';
import MapView, { toLatLng } from '../../components/MapView';
import { Spinner, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useRequestRoom, useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { dateTime, money } from '../../lib/format';
import { getSocket } from '../../lib/socket';

function OfferForm({ request, garage, myOffer, estTravelFee, onDone }) {
  const [eta, setEta] = useState(myOffer?.etaMinutes || 20);
  const [rate, setRate] = useState(myOffer?.baseInspectionRate ?? garage.baseInspectionRate);
  const [note, setNote] = useState(myOffer?.note || '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/requests/${request._id}/offers`, { etaMinutes: Number(eta), baseInspectionRate: Number(rate), note });
      toast.success('Offer sent to the traveler');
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
        <label className="field">ETA (minutes)<input type="number" min="1" max="1440" required value={eta} onChange={(e) => setEta(e.target.value)} /></label>
        <label className="field">Base inspection rate (NPR)<input type="number" min="0" required value={rate} onChange={(e) => setRate(e.target.value)} /></label>
      </div>
      <label className="field">Note to traveler<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Carrying spare tubes and a jack" /></label>
      <div className="banner info">Travel fee is auto-calculated from distance: <b>≈ {money(estTravelFee)}</b>. Estimated total ≈ <b>{money(Number(rate || 0) + estTravelFee)}</b></div>
      <div className="row">
        <button className="btn primary" disabled={busy}>{myOffer ? 'Update offer' : 'Send offer'}</button>
        {myOffer?.status === 'pending' && <button type="button" className="btn danger" onClick={withdraw}>Withdraw</button>}
      </div>
    </form>
  );
}

function InvoiceBuilder({ request, onDone }) {
  const [items, setItems] = useState(() => request.invoice?.items?.filter((i) => !['inspection', 'travel'].includes(i.kind)) || []);
  const [busy, setBusy] = useState(false);
  const update = (i, k, v) => setItems(items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const add = (kind) => setItems([...items, { description: '', kind, qty: 1, unitPrice: 0 }]);
  const total = items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.unitPrice || 0), 0);
  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/requests/${request._id}/invoice`, { items: items.filter((i) => i.description).map((i) => ({ ...i, qty: Number(i.qty), unitPrice: Number(i.unitPrice) })) });
      toast.success('Invoice sent to traveler');
      onDone();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <small className="muted">Base inspection and distance travel fee are added automatically.</small>
      {items.map((it, i) => (
        <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
          <select value={it.kind} onChange={(e) => update(i, 'kind', e.target.value)} style={{ width: 100 }}>
            <option value="part">Part</option><option value="labor">Labour</option><option value="other">Other</option>
          </select>
          <input placeholder="Description" value={it.description} onChange={(e) => update(i, 'description', e.target.value)} />
          <input type="number" min="0.01" step="0.01" value={it.qty} onChange={(e) => update(i, 'qty', e.target.value)} style={{ width: 70 }} aria-label="Quantity" />
          <input type="number" min="0" value={it.unitPrice} onChange={(e) => update(i, 'unitPrice', e.target.value)} style={{ width: 110 }} aria-label="Unit price" />
          <button className="btn ghost sm" onClick={() => setItems(items.filter((_, idx) => idx !== i))}>✕</button>
        </div>
      ))}
      <div className="row">
        <button className="btn ghost sm" onClick={() => add('part')}>+ Spare part</button>
        <button className="btn ghost sm" onClick={() => add('labor')}>+ Labour</button>
      </div>
      <div className="row between">
        <span>Parts & labour: <b>{money(total)}</b></span>
        <button className="btn primary" disabled={busy} onClick={submit}>{request.status === 'invoiced' ? 'Update invoice' : 'Generate invoice'}</button>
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
  const watchRef = useRef(null);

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
      (p) => getSocket()?.emit('location:update', { requestId: id, lat: p.coords.latitude, lng: p.coords.longitude }),
      () => toast.error('Could not read your GPS'),
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchRef.current);
  }, [sharing, id]);

  const status = data?.full?.status;
  useEffect(() => { if (status && !['assigned', 'en_route', 'in_progress'].includes(status)) setSharing(false); }, [status]);

  if (error) return <div className="card"><p>{error}</p><Link to="/garage">← Back to dashboard</Link></div>;
  if (!data) return <Spinner />;
  const r = data.full || data.request;
  const isMine = Boolean(data.full);
  const loc = toLatLng(r.location);
  const title = r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`);
  const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}&travelmode=driving`;

  const act = async (path, body, msg) => {
    try { await api.post(`/requests/${id}/${path}`, body); if (msg) toast.success(msg); load(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/garage" className="muted">← {t('nav.dashboard')}</Link>
          <h1>{r.kind === 'sos' ? '🚨' : '🏠'} {title}</h1>
          <p>{data.distanceKm} km away · {dateTime(r.createdAt)}{r.scheduledAt && ` · Scheduled ${dateTime(r.scheduledAt)}`}</p>
        </div>
        <StatusBadge status={r.status} />
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-title">
              <h3>📍 {r.landmark || 'Traveler location'}</h3>
              <a className="btn primary sm" href={navUrl} target="_blank" rel="noreferrer">🧭 Navigate</a>
            </div>
            <MapView center={loc} zoom={13} markers={[
              { id: 'r', ...loc, icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: 'Traveler' },
              { id: 'g', ...toLatLng(garage.location), icon: 'garage', popup: garage.name },
            ]} />
          </div>

          {r.status === 'open' && !isMine && (
            <div className="card">
              <h3>Send your offer</h3>
              <OfferForm request={r} garage={garage} myOffer={data.myOffer} estTravelFee={data.estTravelFee} onDone={load} />
              {data.myOffer && <p className="mt muted">Your offer: <StatusBadge status={data.myOffer.status} /> · {money(data.myOffer.estimateTotal)} · ETA {data.myOffer.etaMinutes} min</p>}
            </div>
          )}

          {isMine && ['assigned', 'en_route'].includes(r.status) && (
            <div className="card stack">
              <h3>On the way</h3>
              <div className="row">
                {r.status === 'assigned' && <button className="btn primary" onClick={() => { act('depart', null, 'Traveler notified you are on the way'); setSharing(true); }}>🚗 Start trip</button>}
                <button className={`btn ${sharing ? 'ok' : 'ghost'}`} onClick={() => setSharing(!sharing)}>{sharing ? '📡 Sharing live location' : 'Share live location'}</button>
              </div>
              <form className="row" onSubmit={(e) => { e.preventDefault(); act('arrive', { otp }, 'Arrival verified — start work'); }}>
                <input className="otp-input" style={{ maxWidth: 200 }} inputMode="numeric" maxLength={4} placeholder="OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                <button className="btn ok lg" disabled={otp.length !== 4}>Verify arrival OTP</button>
              </form>
              <small className="muted">Ask the traveler for the 4-digit code shown in their app when you arrive.</small>
            </div>
          )}

          {isMine && ['in_progress', 'invoiced'].includes(r.status) && (
            <div className="card">
              <h3>🧾 Itemized invoice</h3>
              {r.invoice?.items?.length > 0 && <div className="mb"><InvoiceView invoice={r.invoice} showCommission /></div>}
              <InvoiceBuilder request={r} onDone={load} />
            </div>
          )}

          {isMine && r.status === 'invoiced' && (
            <div className="card stack">
              <h3>Collect payment</h3>
              <p className="muted">The traveler can pay with eSewa in their app — the job completes automatically. If they pay you directly, confirm below.</p>
              <div className="row">
                <button className="btn ok" onClick={() => window.confirm('Confirm you received cash?') && act('confirm-payment', { method: 'cash' }, 'Job completed')}>💵 Cash received</button>
                <button className="btn ghost" onClick={() => window.confirm('Confirm Fonepay QR received?') && act('confirm-payment', { method: 'fonepay' }, 'Job completed')}>Fonepay QR received</button>
                <button className="btn ghost" onClick={() => window.confirm('Confirm Khalti received?') && act('confirm-payment', { method: 'khalti' }, 'Job completed')}>Khalti received</button>
              </div>
            </div>
          )}

          {isMine && r.status === 'completed' && (
            <div className="card">
              <h3>✅ Job completed</h3>
              <InvoiceView invoice={r.invoice} showCommission />
              <p className="mt">Paid via <b>{r.payment?.method}</b>{r.review?.rating && <> · Rated <span style={{ color: '#f59e0b' }}>{'★'.repeat(r.review.rating)}</span> {r.review.comment}</>}</p>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <h3>Request details</h3>
            <p>
              {r.vehicle?.type && <>🚗 {t(`vehicle.${r.vehicle.type}`)} {r.vehicle.plate && `· ${r.vehicle.plate}`} {r.vehicle.make}<br /></>}
              📡 Radius {r.radiusKm} km · {r.source === 'sms' ? '📶 Offline SMS SOS' : 'via app'}
            </p>
            {r.description && <p>{r.description}</p>}
            {r.photo?.url && <img src={r.photo.url} alt="Breakdown" style={{ borderRadius: 10, maxHeight: 220 }} />}
            {r.voiceNote?.url && <audio src={r.voiceNote.url} controls style={{ width: '100%' }} />}
            {isMine && (r.contactPhone || r.traveler) && <a className="btn ok mt" href={`tel:${r.contactPhone}`}>📞 Call traveler {r.contactPhone}</a>}
          </div>
          {isMine && !['completed', 'cancelled'].includes(r.status) && (
            <div className="card"><h3>💬 Chat</h3><Chat requestId={id} initial={r.messages || []} /></div>
          )}
        </div>
      </div>
    </>
  );
}
