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

export default function GarageAlerts() {
  const navigate = useNavigate();
  const { garage, refresh } = useAuth();
  const { t } = useI18n();

  useSocketEvent('request:new', (p) => {
    if (!garage?.isOnline) return;
    playAlarm();
    const label = p.kind === 'sos' ? `🚨 SOS: ${t(`issue.${p.issueType}`)}` : `🏠 Doorstep: ${t(`service.${p.serviceCategory}`)}`;
    toast((tt) => (
      <span onClick={() => { toast.dismiss(tt.id); navigate(`/garage/requests/${p.requestId}`); }} style={{ cursor: 'pointer' }}>
        <b>{label}</b><br /><small>Tap to view & send an offer</small>
      </span>
    ), { duration: 15000 });
  });

  useSocketEvent('job:assigned', (p) => {
    playAlarm();
    toast.success('Your offer was accepted! Head to the traveler.', { duration: 10000 });
    navigate(`/garage/requests/${p.requestId}`);
  });

  useSocketEvent('garage:kyc', (p) => {
    toast(p.status === 'verified' ? '✅ Your garage KYC is verified!' : `KYC status: ${p.status}`);
    refresh();
  });

  return null;
}
