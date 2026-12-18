import { useMemo, useState } from 'react';
import { useI18n } from '../../context/I18nContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useOnline } from '../../hooks/useOnline';
import { SOS_ISSUES } from '../../lib/constants';
import { dateTime } from '../../lib/format';
import { OFFLINE_CACHE_KEY } from './SosHome';

/** Builds the compact SMS the backend's /sms/inbound parser understands. */
export const buildSosSms = ({ lat, lng, issue, vehicleType, plate }) =>
  ['SOS', `${lat.toFixed(5)},${lng.toFixed(5)}`, issue, vehicleType?.toUpperCase(), plate?.replace(/\s+/g, '')].filter(Boolean).join(' ');

export default function OfflineMode() {
  const { t } = useI18n();
  const online = useOnline();
  const { position, error } = useGeolocation(); // GPS works without mobile data
  const [issue, setIssue] = useState('FT');
  const cache = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(OFFLINE_CACHE_KEY)); } catch { return null; }
  }, []);
  const shortcode = cache?.sosShortcode || '9800000000';
  const pos = position || cache?.center;
  const sms = pos ? buildSosSms({ lat: pos.lat, lng: pos.lng, issue }) : '';
  const smsHref = `sms:${shortcode}${/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(sms)}`;

  return (
    <div className="container narrow" style={{ padding: 0 }}>
      <div className="page-head">
        <div><h1>📶 {t('nav.offline')}</h1><p>Works in dead zones: uses GPS + SMS, no mobile data needed.</p></div>
        <span className={`badge ${online ? 'ok' : 'danger'}`}>{online ? 'Online' : 'Offline'}</span>
      </div>

      <div className="card stack">
        <h3>1 · Send SMS SOS</h3>
        <div className="chips">
          {SOS_ISSUES.map((i) => <button key={i.sms} className={`chip ${issue === i.sms ? 'on' : ''}`} onClick={() => setIssue(i.sms)}>{i.icon} {t(`issue.${i.key}`)}</button>)}
        </div>
        {pos ? (
          <>
            <code style={{ background: '#f1f5f9', padding: '0.6rem', borderRadius: 8 }}>{sms}</code>
            <a className="sos-send pulse" href={smsHref} style={{ textAlign: 'center', textDecoration: 'none' }}>🚨 Send SMS SOS to {shortcode}</a>
            {!position && <small className="muted">Using your last cached location ({error || 'GPS unavailable'}).</small>}
          </>
        ) : (
          <div className="banner warn">Waiting for GPS fix… step outside or near a window.</div>
        )}
      </div>

      <div className="card">
        <h3>2 · Call a nearby garage directly</h3>
        {cache?.garages?.length ? (
          <>
            <small className="muted">Cached {dateTime(cache.generatedAt)} · top-rated within {cache.radiusKm} km</small>
            <div className="list mt">
              {cache.garages.map((g) => (
                <div key={g.phone + g.name} className="list-item">
                  <div className="grow">
                    <div className="title">{g.name}</div>
                    <small>★ {g.rating || 'New'} · {g.distanceKm} km · {g.specializations?.map((s) => t(`spec.${s}`)).join(', ')}</small>
                  </div>
                  <a className="btn ok sm" href={`tel:${g.phone}`}>📞 {g.phone}</a>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">No cached garages yet. Open the SOS screen once while you have data — the app automatically saves garages within 15 km for offline use.</p>
        )}
      </div>

      <div className="card">
        <h3>3 · Emergency numbers</h3>
        <div className="row">
          <a className="btn ghost" href="tel:100">👮 Police 100</a>
          <a className="btn ghost" href="tel:102">🚑 Ambulance 102</a>
          <a className="btn ghost" href="tel:103">🚦 Traffic 103</a>
        </div>
      </div>
    </div>
  );
}
