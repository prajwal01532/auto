import { CalendarClock, Siren } from 'lucide-react';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useSocketEvent } from '../hooks/useSocketEvent';

/** Loud dispatch alert: a siren-like tone generated with Web Audio (no asset needed). */
export function playAlarm() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.value = 0.15;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 6; i++) osc.frequency.setValueAtTime(i % 2 ? 660 : 990, t0 + i * 0.25);
    osc.start(t0);
    osc.stop(t0 + 1.5);
    navigator.vibrate?.([300, 100, 300, 100, 300]);
  } catch {
    /* audio blocked until user interacts */
  }
}

/** System notification so an alert is seen even when the tab is in the background or the phone screen is off. */
function systemNotify(title, body, onClick) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    const n = new Notification(title, { body, icon: '/icon-192.png', tag: title, requireInteraction: true });
    n.onclick = () => { window.focus(); onClick?.(); n.close(); };
  } catch { /* some mobile browsers only allow notifications from a service worker */ }
}

/** Translated KYC status word, falling back to the raw value. */
const kycLabel = (t, s) => { const v = t(`gb.kyc.${s}`); return v === `gb.kyc.${s}` ? s : v; };

export default function GarageAlerts() {
  const navigate = useNavigate();
  const { garage, refresh } = useAuth();
  const { t } = useI18n();

  // Ask once, on the first tap (browsers block permission prompts without a user gesture).
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return undefined;
    const ask = () => Notification.requestPermission().catch(() => {});
    window.addEventListener('pointerdown', ask, { once: true });
    return () => window.removeEventListener('pointerdown', ask);
  }, []);

  useSocketEvent('request:new', (p) => {
    if (!garage?.isOnline) return;
    playAlarm();
    const label = p.kind === 'sos' ? `SOS: ${t(`issue.${p.issueType}`)}` : t('gb.alert.doorstep').replace('{service}', t(`service.${p.serviceCategory}`));
    systemNotify(label, p.distanceKm != null ? t('gb.alert.distBody').replace('{km}', p.distanceKm) : t('gb.alert.nearBody'), () => navigate(`/garage/requests/${p.requestId}`));
    toast((tt) => (
      <span onClick={() => { toast.dismiss(tt.id); navigate(`/garage/requests/${p.requestId}`); }} style={{ cursor: 'pointer' }}>
        <b className="ic">{p.kind === 'sos' ? <Siren size={16} /> : <CalendarClock size={16} />}{label}</b><br /><small>{p.distanceKm != null && `${t('gb.kmAway').replace('{km}', p.distanceKm)} · `}{t('gb.alert.tapOffer')}</small>
      </span>
    ), { duration: 15000 });
  });

  useSocketEvent('job:assigned', (p) => {
    playAlarm();
    toast.success(t('gb.alert.accepted'), { duration: 10000 });
    systemNotify(t('gb.alert.acceptedTitle'), t('gb.alert.acceptedBody'), () => navigate(`/garage/requests/${p.requestId}`));
    navigate(`/garage/requests/${p.requestId}`);
  });

  useSocketEvent('garage:kyc', (p) => {
    toast(p.status === 'verified' ? t('gb.alert.kycVerified') : t('gb.alert.kycStatus').replace('{status}', kycLabel(t, p.status)));
    refresh();
  });

  return null;
}
