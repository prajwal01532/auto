import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { useI18n } from '../context/I18nContext';

const pin = (color) =>
  L.divIcon({ className: '', html: `<div class="marker-pin" style="background:${color}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });

export const ICONS = {
  me: pin('#2563eb'),
  sos: pin('#dc2626'),
  doorstep: pin('#7c3aed'),
  garage: pin('#ea580c'),
  garageOff: pin('#94a3b8'),
  mechanic: pin('#16a34a'),
};

function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true });
  }, [center?.lat, center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Keeps every marker in view (e.g. traveler + mechanic) as they move. */
function FitMarkers({ points }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join('|');
  useEffect(() => {
    if (points.length > 1) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [40, 40], maxZoom: 16, animate: true });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/**
 * markers: [{ id, lat, lng, icon: 'sos'|'garage'|..., popup: ReactNode }]
 * lines: [{ id, from: {lat,lng}, to: {lat,lng}, color?, dashed? }]
 * fit: zoom out to show every marker (overrides follow)
 */
export default function MapView({ center, zoom = 13, markers = [], lines = [], radiusKm, onPick, className = '', follow = true, fit = false }) {
  const { t } = useI18n();
  if (!center) return <div className={`map ${className}`} style={{ display: 'grid', placeItems: 'center', color: '#64748b' }}>{t('cx.map.waiting')}</div>;
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={zoom} className={`map ${className}`} scrollWheelZoom={false}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {fit && markers.length > 1 ? <FitMarkers points={markers} /> : follow && <Recenter center={center} />}
      {onPick && <ClickHandler onPick={onPick} />}
      {radiusKm ? <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: '#ea580c', weight: 1, fillOpacity: 0.06 }} /> : null}
      {lines.map((l) => (
        <Polyline key={l.id} positions={[[l.from.lat, l.from.lng], [l.to.lat, l.to.lng]]} pathOptions={{ color: l.color || '#111827', weight: 4, opacity: 0.75, dashArray: l.dashed ? '8 10' : undefined }} />
      ))}
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]} icon={ICONS[m.icon] || ICONS.garage}>
          {m.popup && <Popup>{m.popup}</Popup>}
        </Marker>
      ))}
    </MapContainer>
  );
}

export const toLatLng = (geo) => (geo?.coordinates ? { lat: geo.coordinates[1], lng: geo.coordinates[0] } : null);
