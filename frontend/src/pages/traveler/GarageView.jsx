import { ArrowLeft, Clock, ExternalLink, MapPin, MessageCircle, Phone, Star, Tags, Wrench } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Spinner, Stars } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { RATE_VEHICLES, jobLabel } from '../../lib/constants';
import { dateOnly, googleMapsUrl, money } from '../../lib/format';

export const priceRange = (min, max) => (min === max ? money(min) : `${money(min)} – ${Number(max).toLocaleString('en-IN')}`);
const vehicleLabel = Object.fromEntries(RATE_VEHICLES);

/** Price list table, shared by the public profile and the garage's own editor preview. */
export function RateCardTable({ items }) {
  const { t } = useI18n();
  const vLabel = (v) => (vehicleLabel[v] ? t(`tv.garage.rv.${v}`) : v);
  const parts = items.filter((i) => i.kind === 'part');
  const labour = items.filter((i) => i.kind === 'labor');
  const Block = ({ title, rows }) => rows.length > 0 && (
    <>
      <h4 className="rate-title">{title}</h4>
      <div className="rate-list">
        {rows.map((i) => (
          <div key={i._id || i.name + i.brand} className="rate-row">
            <div className="rate-name">
              <b>{i.name}</b>
              <small>{[i.brand, i.vehicle !== 'any' && vehicleLabel[i.vehicle] && vLabel(i.vehicle)].filter(Boolean).join(' · ') || vLabel('any')}</small>
            </div>
            <span className="rate-price">{priceRange(i.priceMin, i.priceMax)}</span>
          </div>
        ))}
      </div>
    </>
  );
  return (
    <>
      <Block title={t('tv.garage.parts')} rows={parts} />
      <Block title={t('tv.garage.labour')} rows={labour} />
    </>
  );
}

export default function GarageView() {
  const { id } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { position } = useGeolocation();
  const { data, error } = useApi(`/garages/${id}/profile${position ? `?lat=${position.lat}&lng=${position.lng}` : ''}`);
  const [starting, setStarting] = useState(false);

  if (error) return <div className="card"><p>{error}</p><Link to="/app/garages" className="back-link"><ArrowLeft size={16} /> {t('tv.garage.all')}</Link></div>;
  if (!data) return <Spinner />;
  const g = data.garage;
  const pos = toLatLng(g.location);

  const chat = async () => {
    setStarting(true);
    try {
      const res = await api.post('/chats', { garageId: g._id });
      navigate(`/app/chats/${res.conversationId}`);
    } catch (e) {
      toast.error(e.message);
      setStarting(false);
    }
  };

  return (
    <>
      <Link to="/app/garages" className="back-link"><ArrowLeft size={15} /> {t('tv.garage.all')}</Link>
      <div className="card mb garage-hero">
        <div className="person">
          <div className="avatar lg">{g.name.charAt(0).toUpperCase()}</div>
          <div className="who">
            <h1 style={{ margin: 0 }}>{g.name}</h1>
            <small><Stars value={g.rating} count={g.ratingCount} /> · {t('tv.garage.since').replace('{date}', dateOnly(g.createdAt))}</small>
          </div>
          <span className={`badge ${g.isOnline ? 'ok' : ''}`}>{g.isOnline ? t('tv.garage.onlineNow') : t('tv.offline')}</span>
        </div>
        <div className="kv">
          <div><b>{g.stats?.jobsCompleted || 0}</b><span>{t('tv.garage.jobsDone')}</span></div>
          <div><b>{g.avgResponseMinutes ? t('tv.garage.minutes').replace('{n}', g.avgResponseMinutes) : '—'}</b><span>{t('tv.garage.avgResponse')}</span></div>
          <div><b>{money(g.baseInspectionRate)}</b><span>{t('tv.garage.inspectionFee')}</span></div>
          <div><b>{g.distanceKm != null ? `${g.distanceKm} km` : '—'}</b><span>{t('tv.garage.fromYou')}</span></div>
        </div>
        <div className="btn-row mt">
          <button className="btn primary" onClick={chat} disabled={starting}><MessageCircle size={17} />{starting ? t('tv.garage.opening') : t('tv.garage.chatNow')}</button>
          <a className="btn ok" href={`tel:${g.phone}`}><Phone size={17} />{t('tv.call')}</a>
        </div>
        {!g.available && <div className="banner warn mt">{t('tv.garage.unavailable')}</div>}
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <h3 className="ic"><Tags size={18} />{t('tv.priceList')}</h3>
            <p className="muted" style={{ marginTop: 0 }}>{t('tv.garage.priceNote')}</p>
            {g.rateCard?.length ? <RateCardTable items={g.rateCard} /> : <Empty icon={Tags} title={t('tv.noPriceList')}>{t('tv.garage.askQuote')}</Empty>}
          </div>

          {g.estimates?.length > 0 && (
            <div className="card">
              <h3 className="ic"><Wrench size={18} />{t('tv.garage.typicalCost')}</h3>
              <p className="muted" style={{ marginTop: 0 }}>{t('tv.garage.typicalNote')}</p>
              <div className="rate-list">
                {g.estimates.map((e) => (
                  <div key={e.issueType} className="rate-row">
                    <div className="rate-name"><b>{jobLabel(t, e.issueType)}</b></div>
                    <span className="rate-price">{priceRange(e.min, e.max)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="ic"><Star size={18} />{t('tv.garage.reviews').replace('{n}', data.reviews.length)}</h3>
            {data.reviews.length === 0 ? <p className="muted">{t('tv.garage.noReviews')}</p> : (
              <div className="stack">
                {data.reviews.map((r, i) => (
                  <div key={i} className="review">
                    <div className="row between"><b>{r.by}</b><span style={{ color: '#f59e0b' }}>{'★'.repeat(r.rating)}<span style={{ color: 'var(--line-2)' }}>{'★'.repeat(5 - r.rating)}</span></span></div>
                    {r.comment && <p style={{ margin: '0.25rem 0' }}>{r.comment}</p>}
                    <small className="muted">{r.job && jobLabel(t, r.job)} · {dateOnly(r.at)}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card stack">
            <h3 className="ic" style={{ margin: 0 }}><MapPin size={18} />{t('tv.garage.location')}</h3>
            {g.address && <p style={{ margin: 0 }}>{g.address}{g.highway && ` · ${g.highway}`}</p>}
            <MapView className="short" center={pos} zoom={15} markers={[{ id: 'g', ...pos, icon: 'garage', popup: g.name }, ...(position ? [{ id: 'me', ...position, icon: 'me', popup: t('tv.you') }] : [])]} />
            <a className="btn ghost" href={googleMapsUrl(pos)} target="_blank" rel="noreferrer"><ExternalLink size={16} />{t('tv.garage.openMaps')}</a>
          </div>
          {g.about && <div className="card"><h3>{t('tv.garage.about')}</h3><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{g.about}</p></div>}
          <div className="card">
            <h3 className="ic"><Clock size={18} />{t('tv.garage.services')}</h3>
            <div className="chips">
              {g.specializations?.map((s) => <span key={s} className="chip static">{t(`spec.${s}`)}</span>)}
              {g.homeServiceCertified && <span className="chip static on">{t('tv.garage.doorstep')}</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
