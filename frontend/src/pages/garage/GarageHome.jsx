import { CalendarClock, ChevronRight, Lock, Radio, Route, Siren, Timer, Wrench } from 'lucide-react';
import { Fragment } from 'react';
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

/** Fill a translated template whose {placeholders} may be JSX (e.g. bold text). */
const fill = (tpl, vals) => tpl.split(/(\{\w+\})/).map((part, i) => {
  const m = part.match(/^\{(\w+)\}$/);
  return <Fragment key={i}>{m && m[1] in vals ? vals[m[1]] : part}</Fragment>;
});
/** Translated label for a key, falling back to the raw value when missing. */
const label = (t, key, raw) => { const v = t(key); return v === key ? raw : v; };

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
      toast.success(res.garage.isOnline ? t('gb.home.nowOnline') : t('gb.home.nowOffline'));
    } catch (e) {
      toast.error(e.message);
    }
  };

  const center = toLatLng(garage.location);
  const requests = feed.data?.requests || [];
  const jobsSub = (n) => t('gb.jobs').replace('{n}', n || 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{garage.name}</h1>
          <p><Stars value={garage.rating} count={garage.ratingCount} /> · <StatusBadge status={garage.kycStatus} /> {garage.homeServiceCertified && <span className="badge brand">{t('gb.home.certified')}</span>}</p>
        </div>
        <button className={`btn lg ${garage.isOnline ? 'ok' : 'ghost'}`} onClick={toggleOnline} disabled={!verified}>
          <Radio size={18} />{garage.isOnline ? t('gb.home.onlineBtn') : t('gb.home.goOnline')}
        </button>
      </div>

      {!verified && <div className="banner warn mb"><span className="msg"><Timer size={18} className="icon-inline" /><span>{fill(t('gb.home.kycBanner'), { status: <b>{label(t, `gb.kyc.${garage.kycStatus}`, garage.kycStatus)}</b> })}</span></span>{garage.kycStatus !== 'pending' && <Link className="btn sm ghost" to="/garage/profile">{t('gb.home.updateKyc')}</Link>}</div>}
      {verified && !subscribed && <div className="banner danger mb"><span className="msg"><Lock size={18} className="icon-inline" /><span>{t('gb.home.subInactive')}</span></span><Link className="btn sm primary" to="/garage/subscription">{t('gb.home.subscribe')}</Link></div>}
      {verified && !garage.rateCard?.length && <div className="banner warn mb"><span className="msg"><span>{fill(t('gb.home.pricesBanner'), { priceList: <b>{t('gb.home.priceList')}</b> })}</span></span><Link className="btn sm primary" to="/garage/prices">{t('gb.home.addPrices')}</Link></div>}
      {verified && !garage.payout?.method && <div className="banner info mb"><span className="msg"><span>{t('gb.home.payoutBanner')}</span></span><Link className="btn sm ghost" to="/garage/earnings">{t('gb.home.addAccount')}</Link></div>}
      {subscribed && <div className="banner info mb"><span className="msg"><span>{fill(t('gb.home.subActive'), { date: <b>{dateOnly(garage.subscription.expiresAt)}</b>, plan: label(t, `plan.${garage.subscription.plan}`, garage.subscription.plan) })}</span></span><Link className="btn sm ghost" to="/garage/subscription">{t('gb.home.managePlan')}</Link></div>}

      <div className="grid grid-4 mb">
        <Stat label={t('book.today')} value={money(earnings.data?.today?.net)} sub={jobsSub(earnings.data?.today?.jobs)} />
        <Stat label={t('gb.thisMonth')} value={money(earnings.data?.month?.net)} sub={jobsSub(earnings.data?.month?.jobs)} />
        <Stat label={t('gb.home.activeJobs')} value={jobs.data?.jobs?.length ?? '—'} />
        <Stat label={t('gb.home.avgResponse')} value={garage.avgResponseMinutes ? t('gb.home.minutes').replace('{n}', garage.avgResponseMinutes) : '—'} sub={t('gb.home.completed').replace('{n}', garage.stats?.jobsCompleted || 0)} />
      </div>

      {jobs.data?.jobs?.length > 0 && (
        <div className="card mb">
          <div className="card-title"><h3><Wrench size={18} />{t('gb.home.activeJobs')}</h3></div>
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
          <div className="card-title"><h3><Radio size={18} />{t('gb.home.live')}</h3><button className="btn ghost sm" onClick={feed.reload}>{t('gb.home.refresh')}</button></div>
          {feed.loading && !feed.data ? <Spinner /> : !feed.data?.eligible ? (
            <Empty icon={Lock} title={t('gb.home.lockedEmpty')} />
          ) : requests.length === 0 ? (
            <Empty icon={Route} title={t('gb.home.noRequests')}>
              <small>{t('gb.home.keepOpen')}</small>
            </Empty>
          ) : (
            <div className="list">
              {requests.map((r) => (
                <Link key={r._id} to={`/garage/requests/${r._id}`} className="list-item">
                  <div className={`lead ${r.kind === 'sos' ? 'sos' : 'brand'}`}>{r.kind === 'sos' ? <Siren size={20} /> : <CalendarClock size={20} />}</div>
                  <div className="grow">
                    <div className="title">{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)} {r.vehicle?.type && <small>· {t(`vehicle.${r.vehicle.type}`)}</small>}</div>
                    <small>{t('gb.kmAway').replace('{km}', r.distanceKm)} · {timeAgo(r.createdAt)}{r.landmark && ` · ${r.landmark}`}</small>
                  </div>
                  {r.myOfferStatus ? <StatusBadge status={r.myOfferStatus} /> : <span className="btn primary sm">{t('garages.ui.send')}</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h3>{t('gb.home.map')}</h3>
          <MapView center={center} zoom={11} markers={[
            { id: 'me', ...center, icon: 'garage', popup: garage.name },
            ...requests.map((r) => ({ id: r._id, ...toLatLng(r.location), icon: r.kind === 'sos' ? 'sos' : 'doorstep', popup: <Link to={`/garage/requests/${r._id}`}>{r.kind === 'sos' ? t(`issue.${r.issueType}`) : t(`service.${r.serviceCategory}`)} · {r.distanceKm} km</Link> })),
          ]} />
        </div>
      </div>
    </>
  );
}
