import { Crosshair, ExternalLink, Link2, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useI18n } from '../context/I18nContext';
import api from '../lib/api';
import { googleMapsUrl } from '../lib/format';
import MapView from './MapView';

const KATHMANDU = { lat: 27.7172, lng: 85.324 };

/**
 * Exact garage location: search an area, paste a Google Maps link / Plus Code, or tap the map.
 * The owner's own GPS is never used unless they say they are standing at the garage.
 */
export default function LocationPicker({ pin, onPin, mapsLink, onMapsLink, label }) {
  const { t } = useI18n();
  const [view, setView] = useState(pin || KATHMANDU);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState('');
  const centred = useRef(Boolean(pin));
  // Centre on a saved pin once it loads.
  useEffect(() => { if (pin && !centred.current) { centred.current = true; setView(pin); } }, [pin]);

  const place = (p) => { onPin(p); setView(p); };

  const search = async () => {
    if (query.trim().length < 3) return;
    setBusy('search');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=np&limit=5&q=${encodeURIComponent(query)}`;
      const rows = await (await fetch(url, { headers: { 'Accept-Language': 'en' } })).json();
      setResults(rows);
      if (!rows.length) toast.error(t('cx.loc.noPlace'));
      else setView({ lat: +rows[0].lat, lng: +rows[0].lon });
    } catch {
      toast.error(t('cx.loc.searchDown'));
    } finally {
      setBusy('');
    }
  };

  const fromLink = async () => {
    if (!mapsLink?.trim()) return toast.error(t('cx.loc.pasteFirst'));
    setBusy('link');
    try {
      const ref = pin || view;
      const res = await api.post('/garages/resolve-location', { input: mapsLink, refLat: ref.lat, refLng: ref.lng });
      place({ lat: res.lat, lng: res.lng });
      toast.success(t('cx.loc.pinPlaced'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const useGps = () => {
    if (!navigator.geolocation) return toast.error(t('cx.loc.noGps'));
    if (!window.confirm(t('cx.loc.confirmGps'))) return;
    setBusy('gps');
    navigator.geolocation.getCurrentPosition(
      (p) => { place({ lat: p.coords.latitude, lng: p.coords.longitude }); setBusy(''); },
      () => { toast.error(t('cx.loc.gpsFailed')); setBusy(''); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const shareHelp = t('cx.loc.shareHelp').split('{share}');

  return (
    <div className="stack picker">
      <div className="picker-search">
        <Search size={16} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('cx.loc.searchPlaceholder')} aria-label={t('cx.loc.searchArea')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }} />
        <button type="button" className="btn sm" onClick={search} disabled={busy === 'search'}>{busy === 'search' ? '…' : t('cx.loc.find')}</button>
      </div>
      {results.length > 1 && (
        <div className="chips">
          {results.map((r) => (
            <button type="button" key={r.place_id} className="chip" onClick={() => { setView({ lat: +r.lat, lng: +r.lon }); setResults([]); }}>
              {r.display_name.split(',').slice(0, 2).join(',')}
            </button>
          ))}
        </div>
      )}

      <MapView
        center={view}
        zoom={pin ? 17 : 14}
        follow
        onPick={onPin}
        markers={pin ? [{ id: 'g', ...pin, icon: 'garage', popup: label ?? t('cx.role.garage') }] : []}
      />
      <div className="row between picker-foot">
        {pin ? (
          <small><b>{pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}</b> · <a href={googleMapsUrl(pin)} target="_blank" rel="noreferrer">{t('cx.loc.checkMaps')} <ExternalLink size={12} /></a></small>
        ) : (
          <small className="muted">{t('cx.loc.tapMap')}</small>
        )}
        <button type="button" className="btn ghost sm" onClick={useGps} disabled={busy === 'gps'}><Crosshair size={15} />{t('cx.loc.atGarage')}</button>
      </div>

      <label className="field">
        <span>{t('cx.loc.linkLabel')} <span className="hint">{t('cx.loc.linkHint')}</span></span>
        <div className="row nowrap">
          <input value={mapsLink} onChange={(e) => onMapsLink(e.target.value)} placeholder={t('cx.loc.linkPlaceholder')} style={{ flex: 1, minWidth: 0 }} />
          <button type="button" className="btn sm" onClick={fromLink} disabled={busy === 'link'}><Link2 size={15} />{busy === 'link' ? '…' : t('cx.loc.use')}</button>
        </div>
      </label>
      <small className="muted">{shareHelp[0]}<b>{t('cx.loc.share')}</b>{shareHelp[1]}</small>
    </div>
  );
}
