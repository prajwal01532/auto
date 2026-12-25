import { ArrowLeft, MapPin, Phone, Smartphone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
        <div>
          <Link to="/app" className="back-link"><ArrowLeft size={15} /> {t('nav.sos')}</Link>
          <h1>{t('nav.offline')}</h1>
          <p>No mobile data? Use GPS and SMS instead.</p>
        </div>
        <span className={`badge ${online ? 'ok' : 'danger'}`}>{online ? 'Online' : 'Offline'}</span>
      </div>

      <div className="stack">
        <div className="card stack">
          <div className="step-head"><span className="num">1</span><h3>Send an SMS SOS</h3></div>
          <div className="chips">
            {SOS_ISSUES.map(({ key, sms: code, Icon }) => (
              <button key={code} className={`chip ${issue === code ? 'on' : ''}`} onClick={() => setIssue(code)}><Icon size={15} /> {t(`issue.${key}`)}</button>
            ))}
          </div>
          {pos ? (
            <>
              <code style={{ background: 'var(--soft)', padding: '0.6rem', borderRadius: 8 }}>{sms}</code>
              <a className="sos-send" href={smsHref}><Smartphone size={22} /> Send SMS to {shortcode}</a>
              {!position && <small className="muted">Using your last saved location ({error || 'GPS unavailable'}).</small>}
            </>
          ) : (
            <div className="banner warn"><span className="msg">Waiting for GPS… step outside or near a window.</span></div>
          )}
        </div>

        <div className="card">
          <div className="step-head"><span className="num">2</span><h3>Call a nearby garage</h3></div>
          {cache?.garages?.length ? (
            <>
              <small className="muted">Saved {dateTime(cache.generatedAt)} · top-rated within {cache.radiusKm} km</small>
              <div className="list mt">
                {cache.garages.map((g) => (
                  <div key={g.phone + g.name} className="list-item">
                    <div className="lead"><MapPin size={18} /></div>
                    <div className="grow">
                      <div className="title">{g.name}</div>
                      <small>★ {g.rating || 'New'} · {g.distanceKm} km{g.specializations?.length ? ` · ${g.specializations.map((s) => t(`spec.${s}`)).join(', ')}` : ''}</small>
                    </div>
                    <a className="btn ok sm" href={`tel:${g.phone}`}><Phone size={15} /> Call</a>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>No saved garages yet. Open the SOS screen once while you have data and the app saves garages near you for offline use.</p>
          )}
        </div>
      </div>
    </div>
  );
}
