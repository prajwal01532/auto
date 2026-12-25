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
          <p>{t('tv.offline.sub')}</p>
        </div>
        <span className={`badge ${online ? 'ok' : 'danger'}`}>{online ? t('tv.online') : t('tv.offline')}</span>
      </div>

      <div className="stack">
        <div className="card stack">
          <div className="step-head"><span className="num">1</span><h3>{t('tv.offline.sendTitle')}</h3></div>
          <div className="chips">
            {SOS_ISSUES.map(({ key, sms: code, Icon }) => (
              <button key={code} className={`chip ${issue === code ? 'on' : ''}`} onClick={() => setIssue(code)}><Icon size={15} /> {t(`issue.${key}`)}</button>
            ))}
          </div>
          {pos ? (
            <>
              <code style={{ background: 'var(--soft)', padding: '0.6rem', borderRadius: 8 }}>{sms}</code>
              <a className="sos-send" href={smsHref}><Smartphone size={22} /> {t('tv.offline.sendTo').replace('{number}', shortcode)}</a>
              {!position && <small className="muted">{t('tv.offline.lastSaved').replace('{reason}', error || t('tv.offline.gpsUnavailable'))}</small>}
            </>
          ) : (
            <div className="banner warn"><span className="msg">{t('tv.offline.waitGps')}</span></div>
          )}
        </div>

        <div className="card">
          <div className="step-head"><span className="num">2</span><h3>{t('tv.offline.callTitle')}</h3></div>
          {cache?.garages?.length ? (
            <>
              <small className="muted">{t('tv.offline.savedAt').replace('{date}', dateTime(cache.generatedAt)).replace('{km}', cache.radiusKm)}</small>
              <div className="list mt">
                {cache.garages.map((g) => (
                  <div key={g.phone + g.name} className="list-item">
                    <div className="lead"><MapPin size={18} /></div>
                    <div className="grow">
                      <div className="title">{g.name}</div>
                      <small>★ {g.rating || t('tv.new')} · {g.distanceKm} km{g.specializations?.length ? ` · ${g.specializations.map((s) => t(`spec.${s}`)).join(', ')}` : ''}</small>
                    </div>
                    <a className="btn ok sm" href={`tel:${g.phone}`}><Phone size={15} /> {t('tv.call')}</a>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>{t('tv.offline.noSaved')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
