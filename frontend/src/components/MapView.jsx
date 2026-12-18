import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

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

function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/**
 * markers: [{ id, lat, lng, icon: 'sos'|'garage'|..., popup: ReactNode }]
 */
export default function MapView({ center, zoom = 13, markers = [], radiusKm, onPick, className = '', follow = true }) {
  if (!center) return <div className={`map ${className}`} style={{ display: 'grid', placeItems: 'center', color: '#64748b' }}>Waiting for location…</div>;
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={zoom} className={`map ${className}`} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {follow && <Recenter center={center} />}
      {onPick && <ClickHandler onPick={onPick} />}
      {radiusKm ? <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: '#ea580c', weight: 1, fillOpacity: 0.06 }} /> : null}
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]} icon={ICONS[m.icon] || ICONS.garage}>
          {m.popup && <Popup>{m.popup}</Popup>}
        </Marker>
      ))}
    </MapContainer>
  );
}

export const toLatLng = (geo) => (geo?.coordinates ? { lat: geo.coordinates[1], lng: geo.coordinates[0] } : null);
