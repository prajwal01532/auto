import { CalendarClock, ChevronRight, Lock, Radio, Route, Siren, Timer, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, Navigate } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Spinner, Stars, Stat, StatusBadge } from '../../components/ui';
import { playAlarm } from '../../components/GarageAlerts';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useSocketEvent } from '../../hooks/useSocketEvent';
import api from '../../lib/api';
import { dateOnly, money, timeAgo } from '../../lib/format';

export default function GarageHome() {
  const { garage, setGarage } = useAuth();
  const { t } = useI18n();
  const feed = useApi(garage ? '/garages/me/feed' : null);
  const jobs = useApi(garage ? '/garages/me/jobs?status=active' : null);
  const earnings = useApi(garage ? '/garages/me/earnings' : null);
  useSocketEvent('request:new', () => feed.reload());
  useSocketEvent('request:update', () => { feed.reload(); jobs.reload(); });

  if (!garage) return <Navigate to="/garage/profile" replace />;
  const verified = garage.kycStatus === 'verified';
  const subscribed = garage.subscriptionActive;

  const toggleOnline = async () => {
    try {
      const res = await api.patch('/garages/me', { isOnline: !garage.isOnline });
      setGarage(res.garage);
      if (res.garage.isOnline) playAlarm(); // also unlocks browser audio for later alerts
      toast.success(res.garage.isOnline ? 'You are online. SOS alerts are on' : 'You are offline');
    } catch (e) {
      toast.error(e.message);
    }
  };

  const center = toLatLng(garage.location);
  const requests = feed.data?.requests || [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{garage.name}</h1>
          <p><Stars value={garage.rating} count={garage.ratingCount} /> · <StatusBadge status={garage.kycStatus} /> {garage.homeServiceCertified && <span className="badge brand">Home-service certified</span>}</p>
        </div>
        <button className={`btn lg ${garage.isOnline ? 'ok' : 'ghost'}`} onClick={toggleOnline} disabled={!verified}>
          <Radio size={18} />{garage.isOnline ? 'Online: receiving SOS' : 'Go online'}
        </button>
      </div>

      {!verified && <div className="banner warn mb"><span className="msg"><Timer size={18} className="icon-inline" /><span>Your KYC is <b>{garage.kycStatus}</b>. You'll be visible to travelers once the Super Admin verifies your documents.</span></span>{garage.kycStatus !== 'pending' && <Link className="btn sm ghost" to="/garage/profile">Update KYC</Link>}</div>}
      {verified && !subscribed && <div className="banner danger mb"><span className="msg"><Lock size={18} className="icon-inline" /><span>Your subscription is inactive. Subscribe to appear on the live SOS map and receive jobs.</span></span><Link className="btn sm primary" to="/garage/subscription">Subscribe</Link></div>}
      {verified && !garage.rateCard?.length && <div className="banner warn mb"><span className="msg"><span>Add your <b>price list</b> (parts with brand, and repair costs). Travelers trust garages with published prices, and your bills are checked against it.</span></span><Link className="btn sm primary" to="/garage/prices">Add prices</Link></div>}
      {verified && !garage.payout?.method && <div className="banner info mb"><span className="msg"><span>Add a payout account so Sahayog can send you the money travelers pay by QR.</span></span><Link className="btn sm ghost" to="/garage/earnings">Add account</Link></div>}
      {subscribed && <div className="banner info mb"><span className="msg"><span>Subscription active until <b>{dateOnly(garage.subscription.expiresAt)}</b> ({garage.subscription.plan})</span></span><Link className="btn sm ghost" to="/garage/subscription">Manage plan</Link></div>}

      <div className="grid grid-4 mb">
        <Stat label="Today" value={money(earnings.data?.today?.net)} sub={`${earnings.data?.today?.jobs || 0} jobs`} />
        <Stat label="This month" value={money(earnings.data?.month?.net)} sub={`${earnings.data?.month?.jobs || 0} jobs`} />
        <Stat label="Active jobs" value={jobs.data?.jobs?.length ?? '—'} />
        <Stat label="Avg response" value={garage.avgResponseMinutes ? `${garage.avgResponseMinutes} min` : '—'} sub={`${garage.stats?.jobsCompleted || 0} completed`} />
      </div>

      {jobs.data?.jobs?.length > 0 && (
        <div className="card mb">
          <div className="card-title"><h3><Wrench size={18} />Active jobs</h3></div>
          <div className="list">
            {jobs.data.jobs.map((j) => (
              <Link key={j._id} to={`/garage/requests/${j._id}`} className="list-item">
                <div className={`lead ${j.kind === 'sos' ? 'sos' : 'brand'}`}>{j.kind === 'sos' ? <Siren size={20} /> : <CalendarClock size={20} />}</div>
                <div className="grow">
                  <div className="title">{j.kind === 'sos' ? t(`issue.${j.issueType}`) : t(`service.${j.serviceCategory}`)}</div>
                  <small>{j.traveler?.name || j.traveler?.phone} · {j.landmark}</small>
                </div>
                <StatusBadge status={j.status} />
                <ChevronRight size={18} color="var(--muted)" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="split">
        <div className="card">
          <div className="card-title"><h3><Radio size={18} />Live requests near you</h3><button className="btn ghost sm" onClick={feed.reload}>Refresh</button></div>
          {feed.loading && !feed.data ? <Spinner /> : !feed.data?.eligible ? (
            <Empty icon={Lock} title="Verify KYC and subscribe to see live requests" />
          ) : requests.length === 0 ? (
            <Empty icon={Route} title="No open requests in range right now">
              <small>Keep this tab open — you'll hear a loud alert when a new SOS arrives.</small>
            </Empty>
          ) : (
            <div className="list">
              {requests.map((r) => (
                <Link key={r._id} to={`/garage/requests/${r._id}`} className="list-item">
                  <div className={`lead ${r.kind === 'sos' ? 'sos' : 'brand'}`}>{r.kind === 'sos' ? <Siren size={20} /> : <CalendarClock size={20} />}</div>
                  <div className="grow">
                    <div className="title">{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)} {r.vehicle?.type && <small>· {t(`vehicle.${r.vehicle.type}`)}</small>}</div>
                    <small>{r.distanceKm} km away · {timeAgo(r.createdAt)}{r.landmark && ` · ${r.landmark}`}</small>
                  </div>
                  {r.myOfferStatus ? <StatusBadge status={r.myOfferStatus} /> : <span className="btn primary sm">Send offer</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h3>Map</h3>
          <MapView center={center} zoom={11} markers={[
            { id: 'me', ...center, icon: 'garage', popup: garage.name },
            ...requests.map((r) => ({ id: r._id, ...toLatLng(r.location), icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: <Link to={`/garage/requests/${r._id}`}>{t(`issue.${r.issueType}`)} · {r.distanceKm} km</Link> })),
          ]} />
        </div>
      </div>
    </>
  );
}
