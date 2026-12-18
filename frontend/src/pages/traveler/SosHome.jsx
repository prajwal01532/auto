import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import MapView, { toLatLng } from '../../components/MapView';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import api from '../../lib/api';
import { SOS_ISSUES } from '../../lib/constants';

export const OFFLINE_CACHE_KEY = 'sahayog_offline_directory';

function VoiceRecorder({ onChange }) {
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState('');
  const recRef = useRef(null);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        setUrl(URL.createObjectURL(blob));
        onChange(new File([blob], 'voice-note.webm', { type: blob.type.split(';')[0] }));
        setRecording(false);
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setTimeout(() => rec.state === 'recording' && rec.stop(), 15000);
    } catch {
      toast.error('Microphone permission denied');
    }
  };

  return (
    <div className="row">
      {recording ? (
        <button type="button" className="btn sos sm pulse" onClick={() => recRef.current?.stop()}>■ Stop recording</button>
      ) : (
        <button type="button" className="btn ghost sm" onClick={start}>🎙️ {url ? 'Re-record' : 'Record'}</button>
      )}
      {url && <audio src={url} controls style={{ height: 32 }} />}
      {url && <button type="button" className="btn ghost sm" onClick={() => { setUrl(''); onChange(null); }}>✕</button>}
    </div>
  );
}

export default function SosHome() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { position, setPosition, error: geoError, loading: locating, locate } = useGeolocation();
  const { data: settingsRes } = useApi('/settings/public');
  const { data: vehiclesRes } = useApi('/vehicles');
  const { data: activeRes } = useApi('/requests/mine?kind=sos&active=true');
  const settings = settingsRes?.settings;
  const [issue, setIssue] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [photo, setPhoto] = useState(null);
  const [voiceNote, setVoiceNote] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [sending, setSending] = useState(false);
  const active = activeRes?.requests?.[0];

  useEffect(() => { if (settings) setRadiusKm(settings.defaultRadiusKm); }, [settings]);
  useEffect(() => {
    const def = vehiclesRes?.vehicles?.find((v) => v.isDefault) || vehiclesRes?.vehicles?.[0];
    if (def) setVehicleId(def._id);
  }, [vehiclesRes]);

  // Live nearby garages + refresh the offline cache whenever we have a fix and data.
  useEffect(() => {
    if (!position) return;
    const { lat, lng } = position;
    api.get(`/garages/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`).then((r) => setNearby(r.garages)).catch(() => {});
    api.get(`/garages/offline-directory?lat=${lat}&lng=${lng}`)
      .then((r) => localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(r)))
      .catch(() => {});
  }, [position, radiusKm]);

  const send = async () => {
    if (!position) return toast.error('We need your location to send help');
    if (!issue) return toast.error('Choose what went wrong');
    setSending(true);
    try {
      const fd = new FormData();
      Object.entries({ issueType: issue, lat: position.lat, lng: position.lng, radiusKm, landmark, description, vehicleId }).forEach(([k, v]) => v !== '' && v != null && fd.append(k, v));
      if (photo) fd.append('photo', photo);
      if (voiceNote) fd.append('voiceNote', voiceNote);
      const res = await api.post('/requests/sos', fd);
      toast.success(res.notifiedGarages ? `SOS sent to ${res.notifiedGarages} garages` : 'SOS raised — no garages in range yet, try widening the radius');
      navigate(`/app/requests/${res.request._id}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {active && (
        <div className="banner warn mb">
          <span>⚠️ {t('sos.active')}: <b>{t(`issue.${active.issueType}`)}</b> — {t(`status.${active.status}`)}</span>
          <Link className="btn sm" to={`/app/requests/${active._id}`}>{t('sos.view')}</Link>
        </div>
      )}

      <div className="sos-hero">
        <h1>{t('sos.title')}</h1>
        <p>{t('sos.subtitle')}</p>
        <div className="issue-grid">
          {SOS_ISSUES.map((i) => (
            <button key={i.key} type="button" className={`issue-btn ${issue === i.key ? 'on' : ''}`} onClick={() => setIssue(i.key)} aria-pressed={issue === i.key}>
              <span className="icon">{i.icon}</span>{t(`issue.${i.key}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-title">
            <h3>📍 {t('sos.location')}</h3>
            <button className="btn ghost sm" onClick={locate}>Re-locate</button>
          </div>
          {locating && !position && <p className="muted">{t('sos.locating')}</p>}
          {geoError && !position && (
            <div className="banner danger mb">
              {geoError}. Tap the map to set your position manually.
            </div>
          )}
          <MapView
            center={position || { lat: 27.7172, lng: 85.324 }}
            zoom={12}
            radiusKm={radiusKm}
            onPick={(p) => setPosition(p)}
            markers={[
              ...(position ? [{ id: 'me', ...position, icon: 'me', popup: 'You are here' }] : []),
              ...nearby.map((g) => ({ id: g._id, ...toLatLng(g.location), icon: g.isOnline ? 'garage' : 'garageOff', popup: <><b>{g.name}</b><br />{g.distanceKm} km · ★ {g.rating || 'New'}<br /><a href={`tel:${g.phone}`}>{g.phone}</a></> })),
            ]}
          />
          <div className="row between mt">
            <small>{position ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}${position.accuracy ? ` (±${Math.round(position.accuracy)} m)` : ''}` : 'Tap the map to set location'}</small>
            <span className="badge brand">{nearby.length} {t('sos.nearby')}</span>
          </div>
        </div>

        <div className="card stack">
          <label className="field">{t('sos.radius')}: {radiusKm} km
            <input type="range" min={settings?.minRadiusKm || 5} max={settings?.maxRadiusKm || 30} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
          </label>
          <label className="field">{t('nav.vehicles')}
            <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">— Not specified —</option>
              {vehiclesRes?.vehicles?.map((v) => <option key={v._id} value={v._id}>{t(`vehicle.${v.type}`)} · {v.plate}</option>)}
            </select>
            {!vehiclesRes?.vehicles?.length && <span className="hint"><Link to="/app/vehicles">Add a vehicle</Link> so mechanics can prepare.</span>}
          </label>
          <label className="field">{t('sos.landmark')}
            <input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="e.g. Prithvi Hwy km 84, near Mugling bridge" />
          </label>
          <label className="field">{t('sos.details')}
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
          </label>
          <label className="field">{t('sos.photo')}
            <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
          </label>
          <div className="field">{t('sos.voice')}<VoiceRecorder onChange={setVoiceNote} /></div>
          <button className={`sos-send ${issue && position ? 'pulse' : ''}`} disabled={sending || !issue || !position || Boolean(active)} onClick={send}>
            {sending ? t('loading') : `🚨 ${t('sos.send')}`}
          </button>
          <Link to="/app/offline" className="muted" style={{ textAlign: 'center' }}>No mobile data? Use offline SMS SOS →</Link>
        </div>
      </div>
    </>
  );
}
