import { MapPin, Search, Store, Tags } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { Empty, Spinner, Stars } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import { DEFAULT_CENTER, SPECIALIZATIONS } from '../../lib/constants';

export default function Garages() {
  const { t } = useI18n();
  const { position, loading: locating } = useGeolocation();
  const center = position || (!locating ? DEFAULT_CENTER : null);
  const { data, loading } = useApi(center ? `/garages/nearby?lat=${center.lat}&lng=${center.lng}&radiusKm=500` : null);
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState('');
  const [showMap, setShowMap] = useState(false);

  const garages = useMemo(() => {
    const rx = q.trim().toLowerCase();
    return (data?.garages || []).filter((g) => (!spec || g.specializations?.includes(spec)) && (!rx || `${g.name} ${g.address}`.toLowerCase().includes(rx)));
  }, [data, q, spec]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Garages</h1>
          <p>Verified garages near you. See their prices and reviews, or chat before you book.</p>
        </div>
        <button className="btn ghost sm" onClick={() => setShowMap(!showMap)}><MapPin size={15} />{showMap ? 'Hide map' : 'Show map'}</button>
      </div>

      <div className="card stack mb">
        <div className="picker-search">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search garage or area" aria-label="Search garages" />
        </div>
        <div className="chips">
          <button className={`chip ${!spec ? 'on' : ''}`} onClick={() => setSpec('')}>All</button>
          {SPECIALIZATIONS.map((s) => <button key={s} className={`chip ${spec === s ? 'on' : ''}`} onClick={() => setSpec(spec === s ? '' : s)}>{t(`spec.${s}`)}</button>)}
        </div>
        {showMap && center && (
          <MapView center={center} zoom={12} fit markers={[
            ...(position ? [{ id: 'me', ...position, icon: 'me', popup: 'You' }] : []),
            ...garages.map((g) => ({ id: g._id, ...toLatLng(g.location), icon: g.isOnline ? 'garage' : 'garageOff', popup: <Link to={`/app/garages/${g._id}`}>{g.name} · {g.distanceKm} km</Link> })),
          ]} />
        )}
      </div>

      {loading || !center ? <Spinner /> : garages.length === 0 ? (
        <Empty icon={Store} title="No garages found">{q || spec ? 'Try clearing the search or filter.' : 'No verified garages are listed near you yet.'}</Empty>
      ) : (
        <div className="garage-list">
          {garages.map((g) => (
            <Link key={g._id} to={`/app/garages/${g._id}`} className="garage-card card">
              <div className="person">
                <div className="avatar">{g.name.charAt(0).toUpperCase()}</div>
                <div className="who">
                  <b>{g.name}</b>
                  <small><Stars value={g.rating} count={g.ratingCount} /></small>
                </div>
                <span className={`badge ${g.isOnline ? 'ok' : ''}`}>{g.isOnline ? 'Online' : 'Offline'}</span>
              </div>
              <div className="garage-meta">
                <span><MapPin size={14} />{g.distanceKm} km{g.address && ` · ${g.address}`}</span>
                <span><Tags size={14} />{g.priceItems ? `${g.priceItems} listed prices` : 'No price list yet'}</span>
              </div>
              <div className="chips">{g.specializations?.map((s) => <span key={s} className="chip static">{t(`spec.${s}`)}</span>)}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
