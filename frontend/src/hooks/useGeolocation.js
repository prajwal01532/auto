import { useCallback, useEffect, useState } from 'react';

export function useGeolocation({ watch = false } = {}) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported on this device');
      setLoading(false);
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); setError(null); setLoading(false); },
      (e) => { setError(e.message || 'Location permission denied'); setLoading(false); },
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

  return { position, setPosition, error, loading, locate };
}
