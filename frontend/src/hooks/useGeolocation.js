import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../context/I18nContext';

// browser error codes → our own translated messages
const GEO_ERRORS = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

export function useGeolocation({ watch = false } = {}) {
  const [position, setPosition] = useState(null);
  const { t } = useI18n();
  const [errorCode, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError('unsupported');
      setLoading(false);
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); setError(null); setLoading(false); },
      (e) => { setError(GEO_ERRORS[e.code] || 'unavailable'); setLoading(false); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    locate();
    if (!watch || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      (p) => setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [locate, watch]);

  const error = errorCode ? t(`geo.${errorCode}`) : null;
  return { position, setPosition, error, loading, locate };
}
